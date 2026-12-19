'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useQueryState, parseAsStringLiteral } from 'nuqs';
import { toast } from 'sonner';
import { authService } from '@/lib/auth';
import { clearTokens } from '@/lib/api-client';
import { clearOnboardingDrafts } from '@/lib/onboarding-draft';
import { clearOnboardedMarker } from '@/lib/onboarding';
import { teardownPushSubscription } from '@/lib/push';
import { useSessionCache } from '@/hooks/use-user';
import { SITE_LINKS } from '@/lib/site';
import { cn } from '@/lib/utils';
import { GeneralTab } from './general-tab';
import { PreferenceTab } from './preference-tab';
import { SettingsCard } from './settings-card';

const TAB_IDS = ['general', 'preference', 'privacy', 'earnings'] as const;
type TabId = (typeof TAB_IDS)[number];

const TABS: Array<{ id: TabId; label: string; crumbs: [string, string] }> = [
  { id: 'general', label: 'General Settings', crumbs: ['General', 'Account'] },
  { id: 'preference', label: 'Preference', crumbs: ['Preference', 'Theme Mode'] },
  { id: 'privacy', label: 'Privacy settings', crumbs: ['Privacy', 'Overview'] },
  {
    id: 'earnings',
    label: 'Earning & Payment Settings',
    crumbs: ['Earnings', 'Overview'],
  },
];

const FOOTER_LINKS = [
  { label: 'Terms', href: SITE_LINKS.terms },
  { label: 'Privacy', href: SITE_LINKS.privacy },
  { label: 'FAQ', href: SITE_LINKS.faq },
  { label: 'Help', href: SITE_LINKS.help },
];

export function SettingsShell() {
  const [tab, setTab] = useQueryState(
    'tab',
    parseAsStringLiteral(TAB_IDS).withDefault('general')
  );

  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div
      className={cn(
        'flex w-full flex-col gap-4 rounded-3xl bg-surface-subtle p-4 sm:gap-6 sm:p-6',
        'shadow-[0px_4px_3px_rgba(16,24,40,0.1),0px_10px_7.5px_rgba(16,24,40,0.1)]'
      )}
    >
      {/* Title + breadcrumb */}
      <div className="flex w-full shrink-0 flex-col justify-center gap-1">
        <h1 className="font-heading text-lg leading-[1.4] font-bold text-strong sm:text-xl">
          Settings
        </h1>
        <nav aria-label="Breadcrumb" className="px-2 sm:px-4">
          <ol className="flex flex-wrap items-center gap-2">
            <li className="font-label text-xs leading-[1.6] text-subtle">Settings</li>
            <ChevronRight className="h-3 w-3 shrink-0 text-subtle" aria-hidden />
            <li className="font-label text-xs leading-[1.6] text-subtle">
              {activeTab.crumbs[0]}
            </li>
            <ChevronRight className="h-3 w-3 shrink-0 text-subtle" aria-hidden />
            <li
              aria-current="page"
              className="font-label text-xs leading-[1.6] text-subtle"
            >
              {activeTab.crumbs[1]}
            </li>
          </ol>
        </nav>
      </div>

      {/* Nav + content */}
      <div className="flex w-full flex-col items-start gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div
          className={cn(
            'flex w-full shrink-0 flex-col gap-6 rounded-2xl border border-hairline bg-surface-subtle px-4 py-4 sm:py-6 lg:sticky lg:top-24 lg:w-[340px]',
            'shadow-[0px_4px_3px_rgba(16,24,40,0.1),0px_10px_7.5px_rgba(16,24,40,0.1)]'
          )}
        >
          {/* Horizontally scrollable on small screens, stacked from lg up */}
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:gap-4 lg:overflow-x-visible lg:px-0 lg:pb-0">
            {TABS.map((item) => {
              const isActive = item.id === activeTab.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'font-ui shrink-0 rounded-xl border border-transparent px-4 py-3 text-left text-sm font-medium whitespace-nowrap transition-colors sm:py-3.5 lg:w-full lg:shrink lg:text-base lg:whitespace-normal',
                    'focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                    isActive
                      ? 'border-b-4 border-b-[#6639CA] bg-brand/10 text-body lg:border-b lg:border-b-transparent lg:border-r-4 lg:border-r-[#6639CA]'
                      : 'border-hairline bg-surface-muted text-subtle hover:bg-surface-muted'
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* On mobile these sit below the content instead */}
          <SettingsFooter className="hidden lg:mt-auto lg:flex" />
        </div>

        <div
          className={cn(
            // The tab panel is the only region that scrolls on desktop.
            'flex w-full min-w-0 flex-1 flex-col gap-6 rounded-3xl border-x border-t border-hairline bg-surface-subtle p-4 sm:gap-7 sm:p-6',
            'shadow-[0px_1px_1px_rgba(16,24,40,0.1),0px_1px_1.5px_rgba(16,24,40,0.1)]'
          )}
        >
          {activeTab.id === 'general' && <GeneralTab />}
          {activeTab.id === 'preference' && <PreferenceTab />}
          {activeTab.id === 'privacy' && (
            <InfoTab
              title="Privacy settings"
              text="A customer sees your phone number only after they hire you. There are no privacy options to change yet."
              link={{ href: SITE_LINKS.privacy, label: 'Read the Privacy Policy' }}
            />
          )}
          {activeTab.id === 'earnings' && (
            <InfoTab
              title="Earning & Payment Settings"
              text="Customers pay you directly, so there are no payment settings to change."
              link={{ href: '/handymen/wallet', label: 'See your earnings' }}
            />
          )}
        </div>
      </div>

      <SettingsFooter className="flex shrink-0 lg:hidden" />
    </div>
  );
}

function SettingsFooter({ className }: { className?: string }) {
  const router = useRouter();
  const session = useSessionCache();

  const handleLogout = async () => {
    // Best effort, and before the token is cleared so the DELETE is authorised.
    await teardownPushSubscription();
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear tokens and redirect even if the backend call fails.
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
    <div className={cn('w-full flex-col gap-4', className)}>
      <ul className="flex flex-wrap items-start gap-x-3 gap-y-1">
        {FOOTER_LINKS.map(({ label, href }) => (
          <li
            key={label}
            className="font-ui flex items-center gap-1.5 text-sm leading-[1.6] text-subtle"
          >
            <span aria-hidden className="text-subtle">
              &bull;
            </span>
            <Link
              href={href}
              className="transition-colors hover:text-body focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={handleLogout}
        className="font-ui w-full rounded-lg py-2 text-center text-sm leading-[1.4] font-medium text-destructive transition-colors hover:bg-destructive/5 focus-visible:ring-2 focus-visible:ring-destructive focus-visible:outline-none lg:text-base"
      >
        Logout
      </button>
    </div>
  );
}

/** A tab with nothing to configure yet: explains how it works today. */
function InfoTab({
  title,
  text,
  link,
}: {
  title: string;
  text: string;
  link: { href: string; label: string };
}) {
  return (
    <SettingsCard title={title} radius="lg">
      <p className="font-label text-[13px] leading-[1.6] text-body">{text}</p>
      <Link
        href={link.href}
        className="font-label text-[13px] font-medium text-brand underline underline-offset-4"
      >
        {link.label}
      </Link>
    </SettingsCard>
  );
}
