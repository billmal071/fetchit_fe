'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SettingsCardProps {
  title: string;
  children: ReactNode;
  /** Account uses a 16px radius, the other cards 12px. */
  radius?: 'lg' | 'xl';
  className?: string;
}

/** White panel with an underlined Ubuntu Bold heading. */
export function SettingsCard({
  title,
  children,
  radius = 'xl',
  className,
}: SettingsCardProps) {
  return (
    <section
      className={cn(
        'flex w-full flex-col gap-4 bg-white p-4 sm:gap-6 sm:p-5',
        'shadow-[-2px_2px_6px_rgba(16,24,40,0.06),2px_-2px_8px_rgba(16,24,40,0.06)]',
        radius === 'xl' ? 'rounded-2xl' : 'rounded-xl',
        className
      )}
    >
      <header className="flex w-full items-center border-b border-[#E5E5E5] pb-2">
        <h2 className="font-heading flex-1 text-lg leading-[1.4] font-bold text-[#282828] sm:text-2xl">
          {title}
        </h2>
      </header>
      {children}
    </section>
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
        'font-label shrink-0 rounded-full border border-[#D4D4D4] bg-white px-3 py-2',
        'text-xs leading-[1.2] text-[#282828] transition-colors',
        'hover:bg-[#F5F5F5] focus-visible:ring-2 focus-visible:ring-[#6639CA] focus-visible:outline-none'
      )}
    >
      Edit
    </button>
  );
}
