'use client';

import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/utils';

interface ToggleSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /**
   * Temporarily inert but still focusable (aria-disabled), for in-flight
   * requests: native `disabled` would drop keyboard focus to <body>.
   */
  busy?: boolean;
  /** Accessible name, required because the switch renders no visible label. */
  'aria-label': string;
  className?: string;
}

/**
 * Track 51x31 with a 27px knob and a 2px inset — the geometry from the Figma
 * `Toggle` component, whose docs point at Apple's HIG toggle spec.
 */
export function ToggleSwitch({
  checked,
  onCheckedChange,
  disabled = false,
  busy = false,
  className,
  ...props
}: ToggleSwitchProps) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={(next) => {
        if (!busy) onCheckedChange(next);
      }}
      disabled={disabled}
      aria-disabled={busy || undefined}
      aria-label={props['aria-label']}
      className={cn(
        'relative h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full transition-colors duration-200',
        'focus-visible:ring-brand focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress aria-disabled:opacity-50',
        // Off-state track follows the theme; the knob stays white on both.
        checked ? 'bg-brand' : 'bg-hairline',
        className
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'block h-[27px] w-[27px] rounded-full bg-white transition-transform duration-200',
          'shadow-[0px_0px_0px_0px_rgba(0,0,0,0.04),0px_3px_8px_0px_rgba(0,0,0,0.15),0px_3px_1px_0px_rgba(0,0,0,0.06)]',
          'translate-x-[2px] data-[state=checked]:translate-x-[22px]'
        )}
      />
    </SwitchPrimitive.Root>
  );
}
