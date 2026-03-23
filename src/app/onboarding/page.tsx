'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, Package, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { userService, UserRole } from '@/lib/user';
import { handymanService } from '@/lib/handyman';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';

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
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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

      if (selectedRole === 'customer') {
        router.push('/customer');
      } else if (selectedRole === 'shopper') {
        router.push('/onboarding/personal-details?type=shopper');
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

  return (
    <div className="min-h-screen bg-white flex flex-col items-center">
      {/* Header */}
      <header className="w-full p-6 border-b border-gray-100 flex items-center gap-2">
        <div className="flex h-8 w-8 bg-black rounded items-center justify-center">
          <span className="text-white font-bold text-xl leading-none italic">f</span>
        </div>
        <span className="text-xl font-bold tracking-tight">Fetchit</span>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-12 flex flex-col items-center justify-center">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Choose How You Want to Use Fetchit</h1>
          <p className="text-gray-500 text-lg">To personalize your experience, please tell us your role on the platform.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mb-12">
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
                    ? "border-purple-600 bg-purple-50/10 shadow-sm" 
                    : "border-gray-100 hover:border-gray-200 bg-white shadow-xs"
                )}
              >
                <div className="flex-1 w-full flex flex-col items-center justify-center mb-6 min-h-[160px]">
                  {/* Using Lucide icons as placeholders for the illustrations */}
                  <div className={cn(
                    "p-6 rounded-full",
                    isSelected ? "bg-purple-100/50" : "bg-gray-50",
                    role.id === 'customer' ? "text-purple-600" :
                    role.id === 'shopper' ? "text-indigo-400" :
                    "text-amber-500"
                  )}>
                    <Icon className="w-20 h-20 stroke-1" />
                  </div>
                </div>
                
                <h3 className={cn(
                  "text-lg font-bold mb-3",
                  isSelected ? "text-purple-600" : "text-gray-900"
                )}>
                  {role.title}
                </h3>
                <p className="text-gray-500 text-sm leading-relaxed px-2">
                  {role.description}
                </p>
              </button>
            );
          })}
        </div>

        <Button 
          onClick={handleContinue}
          disabled={!selectedRole || isLoading}
          className="w-full max-w-md bg-purple-600 hover:bg-purple-700 text-white font-medium py-6 rounded-md text-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Setting up your account...' : 'Continue'}
        </Button>
      </main>
    </div>
  );
}
