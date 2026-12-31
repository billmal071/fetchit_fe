'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ProfileView } from '@/app/components/dashboard/handymen/profile-view';
import { ErrorState } from '@/app/components/dashboard/shell/error-state';
import { selectDashboard, toNumber } from '@/lib/handyman-adapters';
import { isFeatureDisabledError } from '@/lib/feature-flags';
import {
  useCompleteProfile,
  useHandymanDashboard,
  useHandymanProfile,
  useServiceCategories,
  useUpdateProfile,
} from '@/hooks/use-handyman';
import type { CompleteProfilePayload, ServiceCategory } from '@/types/handyman';

const profileSchema = z.object({
  bio: z.string().min(10, 'Bio must be at least 10 characters'),
  location: z.string().min(2, 'Location is required'),
  latitude: z.number({ message: 'Must be a valid number' }).min(-90).max(90),
  longitude: z.number({ message: 'Must be a valid number' }).min(-180).max(180),
  hourlyRate: z.number({ message: 'Must be a valid number' }).min(0, 'Hourly rate must be a positive number'),
  yearsOfExperience: z.number({ message: 'Must be a valid number' }).min(0, 'Years of experience must be valid'),
  categoryIds: z.array(z.string().uuid('Invalid category ID format')).min(1, 'Select at least one category'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function HandymanProfilePage() {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);

  const profileQuery = useHandymanProfile();
  const categoriesQuery = useServiceCategories();
  const dashboardQuery = useHandymanDashboard();
  const dashboard = useMemo(() => selectDashboard(dashboardQuery.data), [dashboardQuery.data]);
  const updateProfile = useUpdateProfile();
  const completeProfile = useCompleteProfile();

  const isLoading = profileQuery.isLoading || categoriesQuery.isLoading;
  const isSaving = updateProfile.isPending || completeProfile.isPending;
  const availableCategories: ServiceCategory[] = categoriesQuery.data ?? [];
  const profile = profileQuery.data;
  // The JSX probes several optional shapes (user record vs. bare profile),
  // so this stays intentionally loose.
  const userData = (profile?.user ?? profile) as Record<string, any> | undefined;

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      bio: '',
      location: '',
      latitude: 0,
      longitude: 0,
      hourlyRate: 0,
      yearsOfExperience: 0,
      categoryIds: [],
    },
  });

  // Seed the form when the profile lands, and again when the stored record
  // changes (a save here, or a refetch that brings a newer updatedAt), so the
  // view and a reopened editor never show values older than the server's. A
  // newer record that arrives while the editor is open waits until it closes:
  // a background refetch must not stomp edits in progress.
  const seededVersion = useRef<string | null>(null);
  useEffect(() => {
    if (!profile) return;
    const version = `${profile.id}:${profile.updatedAt ?? ''}`;
    if (seededVersion.current === version) return;
    const sameRecord = seededVersion.current?.startsWith(`${profile.id}:`) ?? false;
    if (isEditing && sameRecord) return;
    seededVersion.current = version;
    form.reset({
      bio: profile.bio ?? '',
      location: profile.location ?? '',
      latitude: profile.latitude ?? 0,
      longitude: profile.longitude ?? 0,
      hourlyRate: toNumber(profile.hourlyRate) ?? 0,
      yearsOfExperience: profile.yearsOfExperience ?? 0,
      categoryIds: profile.categoryIds ?? profile.categories?.map((c) => c.id) ?? [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.updatedAt, isEditing]);

  useEffect(() => {
    if (categoriesQuery.isError) toast.error('Failed to load service categories');
  }, [categoriesQuery.isError]);

  const onSubmit = async (data: ProfileFormValues) => {
    // /profile/complete is the one-time transition out of UNVERIFIED; once the
    // profile exists, an ordinary edit belongs on PATCH /handyman/profile.
    const isFirstCompletion =
      !profile || profile.verificationStatus === 'UNVERIFIED';

    try {
      if (isFirstCompletion) {
        await completeProfile.mutateAsync(data as CompleteProfilePayload);
        toast.success('Profile submitted for verification');
      } else {
        await updateProfile.mutateAsync(data);
        toast.success('Profile updated successfully');
      }
      setIsEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update profile');
    }
  };

  const currentCategories = form.watch('categoryIds');
  const bio = form.watch('bio');
  const location = form.watch('location');
  const hourlyRate = form.watch('hourlyRate');
  const yearsOfExperience = form.watch('yearsOfExperience');

  const handleCategoryToggle = (id: string) => {
    const updatedCategories = currentCategories.includes(id)
      ? currentCategories.filter((catId) => catId !== id)
      : [...currentCategories, id];
    form.setValue('categoryIds', updatedCategories, { shouldValidate: true });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  // An empty profile would read as "you have none", and saving it would overwrite one.
  // A 404 is that case for real: the editor is how the first one gets created.
  const profileMissing =
    profileQuery.error?.statusCode === 404 && !isFeatureDisabledError(profileQuery.error);
  if (profileQuery.isError && !profile && !profileMissing) {
    return (
      <ErrorState
        title="We couldn’t load your profile"
        error={profileQuery.error}
        onRetry={() => profileQuery.refetch()}
      />
    );
  }

  return (
    <div className="relative w-full">
      <button
        onClick={() => router.back()}
        className="flex shrink-0 items-center text-sm font-medium text-subtle hover:text-brand mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1.5" />
        Back
      </button>

      <SurfaceCard title="Profile">
        {!isEditing ? (
          <ProfileView
            name={userData?.username}
            email={userData?.email || userData?.user?.email}
            avatarUrl={userData?.avatar}
            isVerified={profile?.verificationStatus === 'VERIFIED'}
            bio={bio}
            location={location}
            hourlyRate={hourlyRate}
            yearsOfExperience={yearsOfExperience}
            categories={currentCategories
              .map((id) => availableCategories.find((c) => c.id === id))
              .filter((c): c is ServiceCategory => Boolean(c))}
            jobsCompleted={
              dashboardQuery.isError && !dashboardQuery.data ? undefined : dashboard.jobsCompleted
            }
            rating={dashboard.rating}
            isStatsLoading={dashboardQuery.isLoading}
            onEdit={() => setIsEditing(true)}
          />
        ) : (
          <>
            <div className="flex w-full flex-col gap-1 border-b border-hairline pb-3">
              <p className="font-heading-sans text-base font-bold text-strong">Edit Profile</p>
              <p className="font-ui text-xs text-subtle">
                Update your professional details to attract more service requests.
              </p>
            </div>
            <div>
              <form
                onSubmit={form.handleSubmit(onSubmit, () =>
                  toast.error('Please fix the highlighted fields')
                )}
                className="space-y-6"
              >
                <div className="space-y-2">
              <Label htmlFor="bio">Professional Bio</Label>
              <textarea
                id="bio"
                className="w-full flex min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Experienced plumber with 5 years in residential and commercial work"
                {...form.register('bio')}
              />
              {form.formState.errors.bio && (
                <p className="text-sm text-destructive">{form.formState.errors.bio.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  placeholder="Lagos, Ikeja"
                  {...form.register('location')}
                />
                {form.formState.errors.location && (
                  <p className="text-sm text-destructive">{form.formState.errors.location.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="hourlyRate">Hourly Rate (₦)</Label>
                <Input
                  id="hourlyRate"
                  type="number"
                  placeholder="5000"
                  {...form.register('hourlyRate', { valueAsNumber: true })}
                />
                {form.formState.errors.hourlyRate && (
                  <p className="text-sm text-destructive">{form.formState.errors.hourlyRate.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="latitude">Latitude</Label>
                <Input
                  id="latitude"
                  type="number"
                  step="any"
                  placeholder="6.6018"
                  {...form.register('latitude', { valueAsNumber: true })}
                />
                {form.formState.errors.latitude && (
                  <p className="text-sm text-destructive">{form.formState.errors.latitude.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="longitude">Longitude</Label>
                <Input
                  id="longitude"
                  type="number"
                  step="any"
                  placeholder="3.3515"
                  {...form.register('longitude', { valueAsNumber: true })}
                />
                {form.formState.errors.longitude && (
                  <p className="text-sm text-destructive">{form.formState.errors.longitude.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="yearsOfExperience">Years of Experience</Label>
                <Input
                  id="yearsOfExperience"
                  type="number"
                  placeholder="5"
                  {...form.register('yearsOfExperience', { valueAsNumber: true })}
                />
                {form.formState.errors.yearsOfExperience && (
                  <p className="text-sm text-destructive">{form.formState.errors.yearsOfExperience.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <Label id="service-categories-label">Service Categories</Label>
              <div
                role="group"
                aria-labelledby="service-categories-label"
                aria-invalid={form.formState.errors.categoryIds ? true : undefined}
                aria-describedby={form.formState.errors.categoryIds ? 'service-categories-error' : undefined}
                aria-errormessage={form.formState.errors.categoryIds ? 'service-categories-error' : undefined}
                className="grid grid-cols-2 lg:grid-cols-3 gap-3 mt-2"
              >
                {availableCategories.length === 0 ? (
                  <div className="col-span-full text-sm text-subtle py-2 italic">
                    No categories available from server.
                  </div>
                ) : (
                  availableCategories.map((category) => (
                    <div
                      key={category.id}
                      className={`flex items-center space-x-2 border p-3 rounded-lg cursor-pointer transition-colors ${
                        currentCategories.includes(category.id)
                          ? 'border-brand bg-brand/10'
                          : 'border-hairline hover:border-brand'
                      }`}
                      onClick={() => handleCategoryToggle(category.id)}
                    >
                      <div className={`w-4 h-4 rounded-sm border flex items-center justify-center ${
                        currentCategories.includes(category.id) ? 'bg-brand border-brand' : 'border-hairline'
                      }`}>
                        {currentCategories.includes(category.id) && (
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                      <span className="text-sm font-medium">{category.name}</span>
                    </div>
                  ))
                )}
              </div>
              {form.formState.errors.categoryIds && (
                <p id="service-categories-error" role="alert" className="text-sm text-destructive">
                  {/* Per-item (uuid) failures nest under the array and carry no top-level message. */}
                  {form.formState.errors.categoryIds.message ??
                    form.formState.errors.categoryIds.root?.message ??
                    'Select at least one valid category'}
                </p>
              )}
            </div>

            <div className="pt-4 flex justify-end gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  form.reset();
                  setIsEditing(false);
                }}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-brand hover:bg-brand-hover text-white min-w-[150px]"
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Complete Profile'
                )}
              </Button>
            </div>
          </form>
            </div>
          </>
        )}
      </SurfaceCard>
    </div>
  );
}
