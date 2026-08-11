'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Bell, Search, Pencil, User, LogOut } from 'lucide-react';
import { authService } from '@/lib/auth';
import { toast } from 'sonner';
import { ThemeToggle } from '@/app/components/shared/theme-toggle';
import { Logo } from '@/app/components/shared/logo';

export function TopNav() {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always remove tokens and redirect even if backend logout fails
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      toast.success('Logged out successfully');
      router.push('/login');
    }
  };

  return (
    <header className="bg-surface-muted border-hairline flex justify-between border-b px-4 py-4 md:bg-transparent md:px-[83px]">
      {/* Mobile Logo */}
      <div className="text-strong flex items-center md:hidden">
        <Logo className="h-8 w-8" label="Fetchit" />
      </div>

      {/* Desktop Search Bar */}
      <div className="hidden md:flex flex-1 max-w-2xl">
        <div className="relative w-full">
          <input
            type="text"
            className="bg-surface-muted border-hairline text-strong placeholder:text-subtle focus:ring-brand w-full rounded-full border py-3 pr-4 pl-12 text-sm focus:ring-2 focus:outline-none md:h-[84px]"
            placeholder="Search personal shoppers to run errands..."
          />
        </div>
      </div>

      {/* Right Icons */}
      <div className="ml-auto flex items-center gap-4">
        <ThemeToggle variant="bordered" />
        <button className="text-body border-hairline hover:bg-surface-subtle relative flex items-center justify-center rounded-full border p-2 transition-colors md:h-[60px] md:w-[60px]">
          <Bell className="h-6 w-6" />
          <span className="bg-accent-yellow absolute top-2 right-2.5 h-2 w-2 rounded-full drop-shadow"></span>
        </button>
        <button className="text-body border-hairline hover:bg-surface-subtle flex items-center justify-center rounded-full border p-2 transition-colors md:h-[60px] md:w-[60px]">
          <Pencil className="h-6 w-6" />
        </button>

        {/* Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <div
            className="bg-brand/15 hover:border-brand flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-transparent transition-colors md:h-[60px] md:w-[60px]"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          >
            <Image src="/avatar-placeholder.png" alt="Profile" width={40} height={40} className="object-cover" />
          </div>

          {isDropdownOpen && (
            <div className="bg-surface-raised border-hairline absolute right-0 z-50 mt-2 w-48 rounded-xl border py-2 shadow-lg">
              <button 
                onClick={() => {
                  setIsDropdownOpen(false);
                  router.push('/handymen/profile');
                }}
                className="text-body hover:bg-surface-subtle hover:text-brand flex w-full items-center gap-2 px-4 py-3 text-left text-sm transition-colors"
              >
                <User className="h-4 w-4" />
                Profile
              </button>
              <div className="bg-hairline my-1 h-px"></div>
              <button
                onClick={handleLogout}
                className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2 px-4 py-3 text-left text-sm transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
