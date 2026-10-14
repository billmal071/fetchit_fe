'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Package, Wrench } from 'lucide-react';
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
  icon: React.ElementType;
}

const roles: RoleOption[] = [
  {
    id: 'customer',
    title: 'A Customer',
    description: 'I want to request delivery, shopping, errands, or hire a handyman.',
    icon: User,
  },
  {
    id: 'shopper',
    title: 'Personal Shopper / Delivery Partner',
    description: 'I want to earn money by doing deliveries, shopping, and running errands.',
    icon: Package,
  },
  {
    id: 'handyman',
    title: 'Handyman / Skilled Worker',
    description: 'I offer services like cleaning, electrical repair, plumbing, installation & more.',
    icon: Wrench,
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
  const { data: user, isFetching } = useCurrentUser({ refetchOnMount: 'always' });
  const isCheckingUser = !user || isFetching;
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
      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 flex flex-col items-center justify-center">
        <div className="text-center mb-8">
          <h1 className="text-xl font-bold text-strong mb-3 sm:text-2xl">Choose How You Want to Use Fetchit</h1>
          <p className="text-subtle text-sm sm:text-base">To personalize your experience, please tell us your role on the platform.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full mb-8">
          {roles.map((role) => {
            const isSelected = selectedRole === role.id;
            const Icon = role.icon;
            
            return (
              <button
                key={role.id}
                onClick={() => setSelectedRole(role.id)}
                className={cn(
                  "flex flex-col items-center text-center p-8 rounded-3xl border-2 transition-all duration-200 h-full",
                  isSelected 
                    ? "border-brand bg-brand/5 shadow-sm"
                    : "border-hairline hover:border-hairline bg-surface shadow-xs"
                )}
              >
                <div className="flex-1 w-full flex flex-col items-center justify-center mb-6 min-h-[160px]">
                  {/* Using Lucide icons as placeholders for the illustrations */}
                  <div className={cn(
                    "p-6 rounded-full",
                    isSelected ? "bg-brand/10" : "bg-surface-subtle",
                    role.id === 'customer' ? "text-brand" :
                    role.id === 'shopper' ? "text-indigo-400" :
                    "text-amber-500"
                  )}>
                    <Icon className="w-20 h-20 stroke-1" />
                  </div>
                </div>
                
                <h3 className={cn(
                  "text-lg font-bold mb-3",
                  isSelected ? "text-brand" : "text-strong"
                )}>
                  {role.title}
                </h3>
                <p className="text-subtle text-sm leading-relaxed px-2">
                  {role.description}
                </p>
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
