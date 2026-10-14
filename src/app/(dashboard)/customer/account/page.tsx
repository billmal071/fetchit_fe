'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { useCurrentUser, useUpdateCurrentUser } from '@/hooks/use-user';
import { registerSchema } from '@/lib/validations/auth';

// Same rules as sign-up, so an account can't be edited into a shape the API
// would have refused at registration.
const accountSchema = z.object({
  username: registerSchema.shape.username,
  phone: registerSchema.shape.phone,
});

type AccountFormValues = z.infer<typeof accountSchema>;

export default function CustomerAccountPage() {
  const { data: user, isLoading } = useCurrentUser();
  const updateUser = useUpdateCurrentUser();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { username: '', phone: '' },
  });

  useEffect(() => {
    if (user) reset({ username: user.username ?? '', phone: user.phone ?? '' });
  }, [user, reset]);

  const onSubmit = (values: AccountFormValues) =>
    updateUser.mutate(values, {
      onSuccess: (updated) => {
        reset({ username: updated.username ?? '', phone: updated.phone ?? '' });
        toast.success('Account updated');
      },
      onError: (error) => toast.error(error.message || 'Could not update your account'),
    });

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SurfaceCard title="Account">
        {isLoading ? (
          <div className="flex flex-col gap-4">
            {[0, 1, 2].map((row) => (
              <div key={row} className="h-11 animate-pulse rounded-lg bg-surface-muted" />
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email" className="font-ui text-sm text-strong">
                Email
              </Label>
              <Input id="email" value={user?.email ?? ''} disabled readOnly className="h-11" />
              <p className="font-ui text-xs text-subtle">Your sign-in email can’t be changed here.</p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="username" className="font-ui text-sm text-strong">
                Username
              </Label>
              <Input
                id="username"
                autoComplete="username"
                aria-invalid={Boolean(errors.username)}
                aria-describedby={errors.username ? 'username-error' : undefined}
                className="h-11"
                {...register('username')}
              />
              {errors.username && (
                <p id="username-error" role="alert" className="font-ui text-xs text-destructive">
                  {errors.username.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="phone" className="font-ui text-sm text-strong">
                Phone number
              </Label>
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'phone-error' : 'phone-help'}
                className="h-11"
                {...register('phone')}
              />
              {errors.phone ? (
                <p id="phone-error" role="alert" className="font-ui text-xs text-destructive">
                  {errors.phone.message}
                </p>
              ) : (
                <p id="phone-help" className="font-ui text-xs text-subtle">
                  The handyman you hire uses this to reach you.
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!isDirty || updateUser.isPending}
                className="font-ui h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
              >
                {updateUser.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </SurfaceCard>
    </div>
  );
}
