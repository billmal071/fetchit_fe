'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, User, LogOut } from 'lucide-react';
import { authService } from '@/lib/auth';
import { clearTokens } from '@/lib/api-client';
import { clearOnboardingDrafts } from '@/lib/onboarding-draft';
import { clearOnboardedMarker } from '@/lib/onboarding';
import { teardownPushSubscription } from '@/lib/push';
import { toast } from 'sonner';
import { ThemeToggle } from '@/app/components/shared/theme-toggle';
import { NotificationBell } from '@/app/components/shared/notification-bell';
import { Logo } from '@/app/components/shared/logo';
import { useCurrentUser, useSessionCache } from '@/hooks/use-user';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { usePushOwnershipGuard } from '@/hooks/use-push-ownership-guard';

interface TopNavProps {
  /** Where the profile menu item navigates; no item without it. */
  profileHref?: string;
  searchPlaceholder?: string;
  /** The list page the search opens, as `?q=`; no search box without it. */
  searchHref?: string;
  /** The pencil button; hidden without it. */
  quickAction?: { href: string; label: string };
  /** Rendered between the search field and the icon cluster. */
  children?: React.ReactNode;
}

/**
 * Shared dashboard header. Every role's layout passes its own links, so a
 * missing one hides the control rather than opening another role's page.
 */
export function TopNav({
  profileHref,
  searchPlaceholder = 'Search...',
  searchHref,
  quickAction,
  children,
}: TopNavProps = {}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const session = useSessionCache();
  usePushOwnershipGuard();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!searchHref) return;
    const term = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    router.push(term ? `${searchHref}?q=${encodeURIComponent(term)}` : searchHref);
  };

  const handleLogout = async () => {
    // Best effort, and before the token is cleared so the DELETE is authorised.
    await teardownPushSubscription();
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always remove tokens and redirect even if backend logout fails
      clearTokens();
      // Explicit logout: also drop this user's onboarding draft.
      clearOnboardingDrafts();
      // Otherwise the next account on this device skips the role picker.
      clearOnboardedMarker();
      // …and inherits this account's cached profile and role.
      session.endSession();
      toast.success('Logged out successfully');
      router.push('/login');
    }
  };

  return (
    <header className="bg-surface-muted border-hairline md:bg-surface-subtle sticky top-0 z-30 flex items-center justify-between gap-4 border-b px-4 py-3 md:px-6 md:py-4 xl:px-10">
      {/* Mobile Logo */}
      <div className="text-strong flex items-center md:hidden">
        <Logo className="h-8 w-8" label="Fetchit" />
      </div>

      {/* Desktop Search Bar */}
      {searchHref && (
        <div className="hidden max-w-xl min-w-0 flex-1 md:flex">
          <form role="search" onSubmit={handleSearch} className="relative w-full">
            <input
              type="search"
              name="q"
              aria-label={searchPlaceholder}
              className="bg-surface-muted border-hairline text-strong placeholder:text-subtle focus:ring-brand h-11 w-full rounded-full border pr-4 pl-5 text-sm focus:ring-2 focus:outline-none md:h-12"
              placeholder={searchPlaceholder}
            />
          </form>
        </div>
      )}

      {children}

      {/* Right Icons */}
      <div className="ml-auto flex items-center gap-4">
        <ThemeToggle variant="bordered" />
        <NotificationBell />
        {quickAction && (
          <Link
            href={quickAction.href}
            aria-label={quickAction.label}
            title={quickAction.label}
            className="text-body border-hairline hover:bg-surface-subtle flex h-10 w-10 items-center justify-center rounded-full border transition-colors md:h-11 md:w-11"
          >
            <Pencil className="h-5 w-5" aria-hidden />
          </Link>
        )}

        {/* Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-label="Account menu"
            aria-expanded={isDropdownOpen}
            className="bg-brand/15 hover:border-brand flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-transparent transition-colors md:h-11 md:w-11"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          >
            <Avatar className="bg-brand/15 h-full w-full rounded-full">
              <AvatarImage
                src={user?.avatar || undefined}
                alt={user?.username ? `${user.username} profile` : 'Profile'}
              />
              <AvatarFallback className="bg-brand/15 text-brand">
                <User className="h-5 w-5" aria-hidden />
              </AvatarFallback>
            </Avatar>
          </button>

          {isDropdownOpen && (
            <div className="bg-surface-raised border-hairline absolute right-0 z-50 mt-2 w-48 rounded-xl border py-2 shadow-lg">
              {profileHref && (
                <>
                  <button
                    onClick={() => {
                      setIsDropdownOpen(false);
                      router.push(profileHref);
                    }}
                    className="text-body hover:bg-surface-subtle hover:text-brand flex w-full items-center gap-2 px-4 py-3 text-left text-sm transition-colors"
                  >
                    <User className="h-4 w-4" />
                    Profile
                  </button>
                  <div className="bg-hairline my-1 h-px"></div>
                </>
              )}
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
