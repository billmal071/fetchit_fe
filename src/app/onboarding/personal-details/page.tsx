'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, User, Phone, ChevronDown, Home, Camera, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { handymanService } from '@/lib/handyman';
import { validateUpload } from '@/lib/uploads';
import { handymanKeys, useServiceCategories } from '@/hooks/use-handyman';
import type { DocumentType } from '@/types/handyman';
import { useCurrentUser } from '@/hooks/use-user';
import { omitFields } from '@/lib/onboarding-draft';
import { useOnboardingDraft } from '@/hooks/use-onboarding-draft';
import { Logo } from '@/app/components/shared/logo';

const DRAFT_KEY_BASE = 'handyman_onboarding_draft';

/**
 * The API stores a single `hourlyRate` on the profile — there is no price
 * type, per-job rate or range — so the Price Setting choice only changes how
 * the one amount is labelled. Whatever is picked posts as `hourlyRate`.
 */
const RATE_FIELD: Record<string, { label: string; helper?: string }> = {
  hour: { label: 'Hourly Rate (₦)' },
  job: { label: 'Rate per Job (₦)' },
  negotiable: {
    label: 'Starting Rate (₦)',
    helper: 'Your opening figure — you can agree a final price in chat.',
  },
};
const DEFAULT_RATE_FIELD = { label: 'Rate (₦)', helper: undefined };

/** What the API needs on file, not rejected, before it accepts a submission. */
const REQUIRED_DOCUMENTS: Array<{ type: DocumentType; label: string; step: number }> = [
  { type: 'SELFIE', label: 'profile picture', step: 1 },
  { type: 'GOVERNMENT_ID', label: 'government ID', step: 2 },
];

const INITIAL_FORM = {
  fullName: '',
  phone: '',
  location: '',
  address: '',
  nin: '',
  bio: '',
  hourlyRate: '',
  serviceType: '',
  priceSetting: '',
  availability: [] as string[],
  agreedToTerms: false,
};

function PersonalDetailsForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'handyman';
  const userQuery = useCurrentUser();
  const queryClient = useQueryClient();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState(INITIAL_FORM);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [certFileName, setCertFileName] = useState<string | null>(null);
  // Files live outside the localStorage draft: only their names survive a
  // reload, so a resumed draft has to re-pick them before it can upload.
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [certFile, setCertFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const certInputRef = useRef<HTMLInputElement>(null);
  // Document types the API already accepted in this session, so a retry after a
  // later step failed does not upload the same file a second time.
  const uploadedTypesRef = useRef<Set<DocumentType>>(new Set());

  // categoryIds on /profile/complete are UUIDs, so the service picker has to
  // come from /service-categories rather than hardcoded slugs.
  const { data: categories = [], isLoading: isCategoriesLoading } = useServiceCategories();

  const rateField = RATE_FIELD[formData.priceSetting] ?? DEFAULT_RATE_FIELD;

  // Drafts hold no NIN and no selfie data URL, and are keyed per user.
  const draftSnapshot = useMemo(
    () => ({ formData: omitFields(formData, ['nin']), currentStep, certFileName }),
    [formData, currentStep, certFileName]
  );
  // A different user starts with nothing uploaded (refs are touched in effects only).
  const draftUserId = userQuery.data?.id;
  useEffect(() => {
    uploadedTypesRef.current = new Set();
  }, [draftUserId]);
  const { ready: isLoaded, clear: clearDraft } = useOnboardingDraft({
    base: DRAFT_KEY_BASE,
    userId: userQuery.data?.id,
    userPending: userQuery.isPending,
    reset: () => {
      setFormData(INITIAL_FORM);
      setCurrentStep(1);
      setImagePreview(null);
      setCertFileName(null);
      setSelfieFile(null);
      setCertFile(null);
    },
    restore: (saved) => {
      // The NIN is never persisted; the user re-enters it after a reload.
      if (saved.formData && typeof saved.formData === 'object') {
        setFormData({ ...INITIAL_FORM, ...(saved.formData as object), nin: '' });
      }
      if (typeof saved.currentStep === 'number') setCurrentStep(saved.currentStep);
      if (typeof saved.certFileName === 'string') setCertFileName(saved.certFileName);
    },
    snapshot: draftSnapshot,
  });

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Same check as every other upload site, rather than a second hardcoded
      // size limit that can drift from the API's.
      const problem = validateUpload(file);
      if (problem) {
        toast.error(problem);
        e.target.value = '';
        return;
      }
      setSelfieFile(file);
      // A new pick must be uploaded even if an earlier one already was.
      uploadedTypesRef.current.delete('SELFIE');
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCertChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate here, not at submit: an oversized or wrong-typed ID discovered
    // during submit fails *after* completeProfile has already advanced the
    // verification status, which is the expensive failure to be in.
    const problem = validateUpload(file);
    if (problem) {
      toast.error(problem);
      e.target.value = '';
      return;
    }

    setCertFile(file);
    uploadedTypesRef.current.delete('GOVERNMENT_ID');
    setCertFileName(file.name);
  };

  const toggleDay = (day: string) => {
    setFormData(prev => ({
      ...prev,
      availability: prev.availability.includes(day)
        ? prev.availability.filter(d => d !== day)
        : [...prev.availability, day]
    }));
  };

  const proceedToDashboard = () => {
    if (type === 'shopper') {
      router.push('/shopper');
    } else {
      router.push('/handymen');
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 3) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo(0, 0);
    } else {
      handleSubmit();
    }
  };

  /**
   * Verification submit, in the order the API requires:
   *   1. POST /handyman/profile/complete   — creates the profile record
   *   2. POST /handyman/documents (xN)     — registers each hosted file
   *   3. POST /handyman/documents/submit   — hands them to review
   *
   * Step 3 on its own was a no-op: it only submits documents that already
   * exist, and nothing was ever uploading them.
   */
  const handleSubmit = async () => {
    if (!formData.agreedToTerms) {
      toast.error('You must agree to the Terms & Conditions');
      return;
    }

    const hourlyRate = Number(formData.hourlyRate);
    if (!formData.bio.trim()) {
      toast.error('Add a short description of the work you do');
      setCurrentStep(3);
      return;
    }
    if (!formData.serviceType) {
      toast.error('Select the service you offer');
      setCurrentStep(3);
      return;
    }
    if (!formData.priceSetting) {
      toast.error('Choose how you want to be paid');
      setCurrentStep(3);
      return;
    }
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
      toast.error(`Enter a valid ${rateField.label.replace(' (₦)', '').toLowerCase()}`);
      setCurrentStep(3);
      return;
    }

    setIsSubmitting(true);
    try {
      const profilePayload = {
        bio: formData.bio.trim(),
        location: formData.address.trim() || formData.location,
        hourlyRate,
        yearsOfExperience: 0,
        categoryIds: [formData.serviceType],
      };

      // `completeProfile` is a state transition, legal only from UNVERIFIED.
      // Calling it again after a later step failed returns
      // 400 INVALID_VERIFICATION_TRANSITION, which would leave onboarding
      // permanently unsubmittable — the profile has already advanced, so every
      // retry hits the same wall. Read the current status and PATCH instead
      // once the transition has been made.
      const current = await handymanService.getProfile().catch(() => null);
      if (!current || current.verificationStatus === 'UNVERIFIED') {
        await handymanService.completeProfile(profilePayload);
      } else {
        await handymanService.updateProfile(profilePayload);
      }

      const pending: Array<{ type: DocumentType; file: File }> = [];
      if (selfieFile) pending.push({ type: 'SELFIE', file: selfieFile });
      if (certFile) pending.push({ type: 'GOVERNMENT_ID', file: certFile });
      const toUpload = pending.filter(({ type }) => !uploadedTypesRef.current.has(type));

      // A verified handyman is only editing their profile: the API refuses
      // document changes once verified, so nothing is uploaded or submitted.
      if (current?.verificationStatus === 'VERIFIED') {
        if (toUpload.length > 0) {
          const unused = REQUIRED_DOCUMENTS.filter(({ type }) =>
            toUpload.some((d) => d.type === type)
          )
            .map(({ label }) => label)
            .join(' and ');
          toast.success('Profile saved', {
            description: `Your new ${unused} ${toUpload.length > 1 ? 'were' : 'was'} not uploaded: documents can't be changed once your account is verified.`,
          });
        } else {
          toast.success('Profile saved');
        }
      } else {
        for (const document of toUpload) {
          await handymanService.uploadDocument(document);
          uploadedTypesRef.current.add(document.type);
        }

        // Anyone else is submitted once the files on record — these or earlier
        // ones — cover what the API requires.
        const onFile = await handymanService.getDocuments();
        const missing = REQUIRED_DOCUMENTS.filter(
          ({ type }) => !onFile.some((d) => d.type === type && d.status !== 'REJECTED')
        );
        if (missing.length > 0) {
          const files = missing.map(({ label, step }) => `${label} (step ${step})`).join(' and ');
          toast.error('Not submitted for verification yet', {
            description: `Your profile is saved. Attach your ${files}, then submit again.`,
          });
          setCurrentStep(missing[0].step);
          window.scrollTo(0, 0);
          return;
        }
        await handymanService.submitDocuments();
        toast.success('Submitted for verification');
      }

      clearDraft();
      setTimeout(proceedToDashboard, 1200);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit. Please try again.');
    } finally {
      // Also after a partial failure: the profile may already have advanced,
      // and the dashboard would otherwise show the old status until it goes stale.
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
      queryClient.invalidateQueries({ queryKey: handymanKeys.profile() });
      queryClient.invalidateQueries({ queryKey: handymanKeys.documents() });
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    toast.info('Draft saved. Setup skipped for now.');
    proceedToDashboard();
  };

  if (!isLoaded) {
    return (
      <div role="status" aria-label="Loading" className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Header */}
      <header className="w-full bg-surface px-6 py-4 border-b border-hairline flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Logo className="text-strong h-8 w-8" />
          <span className="text-lg font-bold tracking-tight">Fetchit</span>
        </div>
        <Button 
          variant="outline" 
          onClick={handleSkip} 
          className="rounded-full px-6 text-brand bg-brand/10 border-brand/20 hover:bg-brand/15"
        >
          Skip
        </Button>
      </header>

      {/* Main Form Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-10 my-8">
        
        {/* Progress bar tabs */}
        <div className="flex gap-4 mb-10 w-full max-w-2xl">
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 1 ? 'bg-brand' : 'bg-surface-muted'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 2 ? 'bg-brand' : 'bg-surface-muted'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 3 ? 'bg-brand' : 'bg-surface-muted'}`} />
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-strong mb-2">
            Step {currentStep} - {
              currentStep === 1 ? 'Personal Details' : 
              currentStep === 2 ? 'Verification & Proof' : 
              'Services & Pricing'
            }
          </h1>
          <p className="text-body text-sm">
            {currentStep === 1 ? 'Set your profile' :
             currentStep === 2 ? 'Verify your identity' : 
             'Set your service details'}
          </p>
        </div>

        <form onSubmit={handleNextStep} className="space-y-8 max-w-2xl">
          {/* STEP 1 */}
          {currentStep === 1 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-medium text-body">Full Name</Label>
                  <div className="relative">
                    <Input id="fullName" value={formData.fullName} onChange={e => handleInputChange('fullName', e.target.value)} required />
                    <User className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium text-body">Phone Number</Label>
                  <div className="relative">
                    <Input id="phone" type="tel" value={formData.phone} onChange={e => handleInputChange('phone', e.target.value)} required />
                    <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium text-body">Set Your Location</Label>
                  <div className="relative">
                    <select id="location" value={formData.location} onChange={e => handleInputChange('location', e.target.value)} required className="w-full appearance-none pl-4 pr-10 h-10 bg-surface rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm h-10">
                      <option value="" disabled>Select State</option>
                      <option value="lagos">Lagos State</option>
                      <option value="ogun">Ogun State</option>
                      <option value="abuja">Abuja (FCT)</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-medium text-body">Home Address</Label>
                  <div className="relative">
                    <Input id="address" value={formData.address} onChange={e => handleInputChange('address', e.target.value)} required />
                    <Home className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle" />
                  </div>
                  <p className="text-[10px] text-body">This is for admin records only*</p>
                </div>
              </div>

              <div className="flex items-center mt-6">
                <div className="relative shrink-0 cursor-pointer" onClick={handleImageClick}>
                  <div className="w-24 h-24 rounded-full border-2 border-dashed border-hairline flex items-center justify-center bg-surface-subtle overflow-hidden group hover:border-brand/60 transition-colors">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Profile Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-subtle group-hover:text-brand transition-colors">
                      <User className="w-10 h-10" />
                    </div>
                  )}
                  </div>
                  <div className="absolute right-0 bottom-0 bg-surface rounded-full p-1 border border-hairline shadow-sm translate-x-1/4 translate-y-1/4">
                    <div className="bg-surface-muted rounded-full p-1"><Camera className="w-4 h-4 text-body" /></div>
                  </div>
                </div>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/jpeg,image/png,image/webp" className="hidden" />
                <div className="ml-6">
                  <h3 className="text-sm font-medium text-strong mb-1">Upload profile picture</h3>
                  <p className="text-xs text-body">Use a clear face photo. This helps customers trust you.</p>
                </div>
              </div>
            </>
          )}

          {/* STEP 2 */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div className="space-y-2">
                <Label htmlFor="nin" className="text-sm font-medium text-body">National Identity Number (NIN)</Label>
                <Input id="nin" placeholder="e.g 0432444444" value={formData.nin} onChange={e => handleInputChange('nin', e.target.value)} required />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-body">Upload Government ID</Label>
                <div className="relative w-full">
                  <div onClick={() => certInputRef.current?.click()} className="flex items-center justify-center w-full h-10 px-4 transition bg-surface border border-hairline border-dashed rounded-md appearance-none cursor-pointer hover:border-brand/60 focus:outline-none">
                    <span className="flex items-center space-x-2">
                      <Upload className="w-4 h-4 text-body" />
                      <span className="font-medium text-body text-sm">
                        {certFileName ? certFileName : 'Upload'}
                      </span>
                    </span>
                  </div>
                  <input type="file" ref={certInputRef} onChange={handleCertChange} className="hidden" accept="application/pdf,image/jpeg,image/png,image/webp" />
                </div>
                <p className="text-[10px] text-body">Required for verification, e.g. NIN slip, passport, driver&apos;s licence or voter&apos;s card.</p>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {currentStep === 3 && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="serviceType" className="text-sm font-medium text-body">Select Service</Label>
                  <div className="relative">
                    <select id="serviceType" value={formData.serviceType} onChange={e => handleInputChange('serviceType', e.target.value)} required className="w-full appearance-none pl-4 pr-10 h-10 bg-surface rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm text-subtle">
                      <option value="" disabled>
                        {isCategoriesLoading ? 'Loading services…' : 'Select Service type'}
                      </option>
                      {categories.map(category => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priceSetting" className="text-sm font-medium text-body">Price Setting</Label>
                  <div className="relative">
                    <select id="priceSetting" value={formData.priceSetting} onChange={e => handleInputChange('priceSetting', e.target.value)} required className="w-full appearance-none pl-4 pr-10 h-10 bg-surface rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm text-subtle">
                      <option value="" disabled>Select Price Setting</option>
                      <option value="job">Price Per Job</option>
                      <option value="hour">Price Per Hour</option>
                      <option value="negotiable">Negotiable</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="hourlyRate" className="text-sm font-medium text-body">{rateField.label}</Label>
                  <Input
                    id="hourlyRate"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder="e.g 5000"
                    value={formData.hourlyRate}
                    onChange={e => handleInputChange('hourlyRate', e.target.value)}
                    required
                  />
                  {rateField.helper && (
                    <p className="text-xs text-body">{rateField.helper}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio" className="text-sm font-medium text-body">About your work</Label>
                <textarea
                  id="bio"
                  rows={4}
                  minLength={10}
                  placeholder="Tell customers what you do and how long you have been doing it."
                  value={formData.bio}
                  onChange={e => handleInputChange('bio', e.target.value)}
                  required
                  className="w-full rounded-md border border-input bg-surface p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-medium text-body">Availability Time</Label>
                <div className="flex flex-wrap gap-3">
                  {daysOfWeek.map(day => {
                    const isActive = formData.availability.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`px-4 py-1.5 rounded-full text-sm transition-colors ${isActive ? 'bg-brand text-white' : 'bg-brand/25 text-brand hover:bg-brand/40'}`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-start space-x-2 pt-6">
                <input 
                  type="checkbox" 
                  id="terms" 
                  checked={formData.agreedToTerms}
                  onChange={e => handleInputChange('agreedToTerms', e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-hairline text-brand focus:ring-brand"
                />
                <label htmlFor="terms" className="text-xs text-body leading-tight">
                  I understand that all information provided is accurate and I agree to Fetchit&apos;s <span className="text-brand">Terms & Conditions</span>.
                </label>
              </div>
            </div>
          )}

          <div className="pt-8 flex justify-between items-center">
            {currentStep > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(prev => prev - 1)}
                className="px-8 py-5 border-hairline text-body hover:bg-surface-subtle rounded-md transition-colors"
              >
                Back
              </Button>
            ) : (
              <div />
            )}
            <Button 
              type="submit" 
              disabled={isSubmitting || (currentStep === 3 && !formData.agreedToTerms)}
              className="px-10 py-5 bg-brand hover:bg-brand text-white rounded-md transition-colors shadow-sm min-w-[140px]"
            >
              {isSubmitting ? 'Submitting...' : currentStep === 3 ? 'Submit' : 'Continue'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function PersonalDetailsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand"></div>
      </div>
    }>
      <PersonalDetailsForm />
    </Suspense>
  );
}
