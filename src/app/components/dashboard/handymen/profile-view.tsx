'use client';

import type { ReactNode } from 'react';
import { BadgeCheck, MapPin, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProfileHeader } from '@/app/components/dashboard/handymen/profile-header';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import type { ServiceCategory } from '@/types/handyman';

/** A bordered sub-panel inside the outer Profile card. */
function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="border-hairline bg-surface flex w-full flex-col gap-4 rounded-2xl border p-4 sm:p-5">
      {title && (
        <h3 className="font-heading border-hairline text-strong border-b pb-2 text-sm font-bold sm:text-base">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="border-hairline bg-surface-subtle text-body font-ui rounded-full border px-3 py-1 text-xs">
      {children}
    </span>
  );
}

function StatTile({ value, label, isLoading }: { value: string; label: string; isLoading?: boolean }) {
  return (
    <div className="bg-surface-subtle flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-4 text-center">
      {isLoading ? (
        <span className="bg-hairline h-6 w-10 animate-pulse rounded" />
      ) : (
        <span className="font-heading text-strong text-lg font-bold">{value}</span>
      )}
      <span className="font-ui text-subtle text-xs">{label}</span>
    </div>
  );
}

interface ProfileViewProps {
  name?: string;
  email?: string;
  avatarUrl?: string;
  isVerified: boolean;
  bio?: string;
  location?: string;
  hourlyRate?: number;
  yearsOfExperience?: number;
  categories: ServiceCategory[];
  jobsCompleted: number;
  rating: number;
  isStatsLoading: boolean;
  onEdit: () => void;
}

/**
 * Read-only handyman profile. Sections whose data has no endpoint yet (works,
 * certifications, response rate, notification preferences) render their empty
 * or disabled state rather than sample content.
 */
export function ProfileView({
  name,
  email,
  avatarUrl,
  isVerified,
  bio,
  location,
  hourlyRate,
  yearsOfExperience,
  categories,
  jobsCompleted,
  rating,
  isStatsLoading,
  onEdit,
}: ProfileViewProps) {
  const subtitle = [email, categories[0]?.name].filter(Boolean).join(' · ') || 'No email associated';

  return (
    <div className="flex w-full flex-col gap-4 sm:gap-5">
      <Panel>
        <ProfileHeader
          name={name}
          nameBadge={
            isVerified ? (
              <BadgeCheck className="h-4 w-4 shrink-0 fill-brand text-white" aria-label="Verified" />
            ) : undefined
          }
          subtitle={subtitle}
          avatarUrl={avatarUrl}
          action={
            <Button onClick={onEdit} size="sm" variant="outline" className="shrink-0 rounded-full">
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit Profile
            </Button>
          }
        />

        <div className="flex flex-col gap-3 px-2">
          <p className="font-ui text-body text-sm leading-relaxed whitespace-pre-wrap">
            {bio || <span className="text-subtle italic">No bio yet. Click Edit Profile to add one.</span>}
          </p>

          <div className="flex flex-wrap gap-2">
            {yearsOfExperience ? <Chip>{yearsOfExperience} yrs experience</Chip> : null}
            {hourlyRate ? <Chip>₦{hourlyRate.toLocaleString()}/hr</Chip> : null}
            {categories.map((category) => (
              <Chip key={category.id}>{category.name}</Chip>
            ))}
          </div>

          <p className="font-ui text-subtle flex items-center gap-1.5 text-xs">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {location || 'Location not set'}
          </p>
        </div>
      </Panel>

      <Panel>
        <div className="grid grid-cols-3 gap-3">
          <StatTile value={String(jobsCompleted)} label="Jobs Done" isLoading={isStatsLoading} />
          <StatTile value={rating ? rating.toFixed(1) : '—'} label="Rating" isLoading={isStatsLoading} />
          {/* No endpoint reports a response rate yet. */}
          <StatTile value="—" label="Response rate" />
        </div>
      </Panel>

      <Panel title="Works">
        <EmptyState message="Your completed works will show here." />
      </Panel>

      <Panel title="Certifications">
        <p className="font-ui text-subtle py-2 text-sm">No certifications added yet.</p>
      </Panel>

      <Panel title="Notification Preferences">
        {/* Disabled until the API can store these preferences. */}
        {[
          { label: 'Job Requests', description: 'Notify me of new job requests' },
          { label: 'Job Completed', description: 'Notify me when a job is completed' },
        ].map((pref) => (
          <div key={pref.label} className="flex items-center justify-between gap-4 px-1">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-label text-body text-sm font-semibold">{pref.label}</p>
              <p className="font-label text-subtle text-xs">{pref.description}</p>
            </div>
            <ToggleSwitch checked={false} onCheckedChange={() => {}} disabled aria-label={pref.label} />
          </div>
        ))}
      </Panel>
    </div>
  );
}
