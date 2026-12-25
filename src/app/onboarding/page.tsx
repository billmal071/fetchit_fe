'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { userService, UserRole } from '@/lib/user';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';
import { Logo } from '@/app/components/shared/logo';
import { dashboardForRole, markOnboarded, needsRoleSelection } from '@/lib/onboarding';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentUser, userKeys } from '@/hooks/use-user';
import { Loader2 } from 'lucide-react';

type Role = 'customer' | 'shopper' | 'handyman';

interface RoleOption {
  id: Role;
  title: string;
  description: string;
  image: string;
}

const roles: RoleOption[] = [
  {
    id: 'customer',
    title: 'A Customer',
    description: 'I want to request delivery, shopping, errands, or hire a handyman.',
    image: '/customer.png',
  },
  {
    id: 'shopper',
    title: 'Personal Shopper / Delivery Partner',
    description: 'I want to earn money by doing deliveries, shopping, and running errands.',
    image: '/personalshopper.png',
  },
  {
    id: 'handyman',
    title: 'Handyman / Skilled Worker',
    description: 'I offer services like cleaning, electrical repair, plumbing, installation & more.',
    image: '/handyman.png',
  },
];

export default function OnboardingPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-surface">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // This route is only for an account that has not picked a role yet.
  // Anyone already onboarded is sent to their dashboard rather than being
  // shown a picker that would re-assign their role.
  // Always re-read the account from the API here. This page decides whether
  // to skip the picker, so it must never act on a cached user — that is how a
  // new account was once sent to the previous account's dashboard.
  const { data: user, isFetching, isError, refetch } = useCurrentUser({ refetchOnMount: 'always' });
  const isCheckingUser = !user || isFetching;
  // The lookup settled with an error and there is no account to act on. A tab
  // handed to another account lands here with an empty cache, so this must
  // not sit on the spinner: say so and offer a retry. A failed lookup alone
  // does not show the credentials are bad, so nothing is cleared.
  const lookupFailed = !user && isError && !isFetching;
  // `?change=1` (from the customer Account page) reopens the picker for a
  // customer. The API still decides: it refuses if a role was already chosen.
  const wantsToChange =
    searchParams.get('change') === '1' && user?.role?.toUpperCase() === UserRole.CUSTOMER;
  const alreadyOnboarded = !isCheckingUser && !wantsToChange && !needsRoleSelection(user);

  useEffect(() => {
    if (!user || !alreadyOnboarded) return;
    router.replace(dashboardForRole(user.role) ?? '/customer');
  }, [user, alreadyOnboarded, router]);

  const roleMap: Record<Role, UserRole> = {
    customer: UserRole.CUSTOMER,
    shopper: UserRole.PERSONAL_SHOPPER,
    handyman: UserRole.HANDYMAN,
  };

  const handleContinue = async () => {
    if (!selectedRole) return;

    setIsLoading(true);
    try {
      await userService.onboard(roleMap[selectedRole]);
      // The cached account still carries the old role. Mark it stale so the
      // next screen refetches it — without refetching here, which would
      // re-run this page's redirect guard and race the navigation below.
      void queryClient.invalidateQueries({ queryKey: userKeys.me, refetchType: 'none' });
      // Remembers the choice locally: the API exposes no onboarding flag, and
      // CUSTOMER is indistinguishable from "never chose" without one.
      if (user) markOnboarded(user.id);

      if (selectedRole === 'customer') {
        router.push('/customer');
      } else if (selectedRole === 'shopper') {
        router.push('/shopper/onboarding');
      } else if (selectedRole === 'handyman') {
        router.push('/onboarding/personal-details?type=handyman');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message || 'Failed to set role. Please try again.');
      } else {
        toast.error('Something went wrong. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (lookupFailed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-surface p-4 text-center">
        <p role="alert" className="text-sm">
          We could not load your account. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-md bg-brand px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
        <Link href="/login" className="text-sm text-brand underline">
          Sign in again
        </Link>
      </div>
    );
  }

  if (isCheckingUser || alreadyOnboarded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center">
      {/* Header */}
      <header className="w-full border-b border-hairline px-6 py-4 flex items-center gap-2">
        <Logo className="text-strong h-8 w-8" />
        <span className="text-lg font-bold tracking-tight">Fetchit</span>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1328px] mx-auto px-6 py-10 flex flex-col items-center justify-center">
        <div className="text-center mb-8">
          <h1 className="text-xl font-bold text-strong mb-3 sm:text-2xl">Choose How You Want to Use Fetchit</h1>
          <p className="text-subtle text-sm sm:text-base">To personalize your experience, please tell us your role on the platform.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full max-w-[1280px] mb-8">
          {roles.map((role) => {
            const isSelected = selectedRole === role.id;
            return (
              <button
                key={role.id}
                onClick={() => setSelectedRole(role.id)}
                className={cn(
                  "flex h-[400px] w-full flex-col overflow-hidden text-center rounded-3xl border-2 bg-white transition-all duration-200",
                  isSelected
                    ? "border-brand shadow-sm"
                    : "border-hairline hover:border-hairline shadow-xs"
                )}
              >
                {/* The illustration fills everything above the copy, scaled to fit uncropped. */}
                <div className="relative w-full flex-1">
                  <Image
                    src={role.image}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 420px, 100vw"
                    className="object-contain"
                  />
                </div>

                <div className="flex flex-col items-center px-6 pb-6">
                  <h3 className={cn(
                    "text-xl font-semibold mb-2",
                    isSelected ? "text-brand" : "text-black"
                  )}>
                    {role.title}
                  </h3>
                  <p className="text-black text-xs font-normal leading-relaxed px-2">
                    {role.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <Button 
          onClick={handleContinue}
          disabled={!selectedRole || isLoading}
          className="w-full max-w-md bg-brand hover:bg-brand-hover text-white font-medium py-6 rounded-md text-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Setting up your account...' : 'Continue'}
        </Button>
      </main>
    </div>
  );
}
