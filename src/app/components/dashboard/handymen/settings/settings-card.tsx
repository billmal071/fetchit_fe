'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SurfaceCard } from '../surface-card';

interface SettingsCardProps {
  title: string;
  children: ReactNode;
  /** Account uses a 16px radius, the other cards 12px. */
  radius?: 'lg' | 'xl';
  className?: string;
}

/**
 * Settings panel. Kept as a named export because the settings tabs read
 * better for it, but the visuals now live in the shared `SurfaceCard` so every
 * handyman page draws from one definition.
 */
export function SettingsCard({ title, children, radius, className }: SettingsCardProps) {
  return (
    <SurfaceCard title={title} radius={radius} className={className}>
      {children}
    </SurfaceCard>
  );
}

interface EditPillButtonProps {
  onClick?: () => void;
  /** Names the thing being edited, e.g. "profile" — used for the accessible label. */
  label: string;
}

/** Small outlined "Edit" pill sitting at the end of a settings row. */
export function EditPillButton({ onClick, label }: EditPillButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit ${label}`}
      className={cn(
        'font-label shrink-0 rounded-full border border-hairline bg-surface px-3 py-2',
        'text-xs leading-[1.2] text-strong transition-colors',
        'hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none'
      )}
    >
      Edit
    </button>
  );
}
