'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  /**
   * `plain` is a bare icon button for surfaces that already have a border of
   * their own (the landing navbar pill); `bordered` adds the ring used by the
   * dashboard top nav so it matches the bell/pencil buttons beside it.
   */
  variant?: 'plain' | 'bordered';
  className?: string;
}

/**
 * Flips between the light and dark themes.
 *
 * next-themes only knows the active theme after hydration, so until then this
 * renders the icon frame with no glyph inside. Swapping the glyph on the client
 * would otherwise produce a hydration mismatch, and hiding the whole button
 * would shift the layout as it appears.
 */
export function ThemeToggle({ variant = 'plain', className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      // Before hydration the button has no meaningful action, so keep it out of
      // the tab order and away from screen readers rather than announcing a
      // label that may be wrong.
      aria-hidden={!mounted}
      tabIndex={mounted ? 0 : -1}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
        'text-body hover:text-brand hover:bg-brand/10',
        'focus-visible:ring-brand focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        variant === 'bordered'
          ? 'border-hairline h-10 w-10 border md:h-[60px] md:w-[60px]'
          : 'h-9 w-9 lg:h-11 lg:w-11',
        className
      )}
    >
      {mounted &&
        (isDark ? (
          <Sun className="h-5 w-5 lg:h-6 lg:w-6" strokeWidth={1.75} />
        ) : (
          <Moon className="h-5 w-5 lg:h-6 lg:w-6" strokeWidth={1.75} />
        ))}
    </button>
  );
}
