'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Subscribed as an external store so the value is read during render, not set from an effect. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );
}

/**
 * Order follows the Figma auth screens (section 229:540), read off the dot
 * states: delivery leads, then cleaning, then the laptop shot.
 *
 * Filenames describe their contents rather than their position — renaming a
 * slide is then a code change rather than an in-place file swap, which is what
 * left stale bytes cached against the old `slide-N.jpg` URLs.
 */
const SLIDES = [
  {
    src: '/images/auth/delivery.jpg',
    alt: 'A courier delivering packages to a front door',
  },
  {
    src: '/images/auth/cleaning.jpg',
    alt: 'A cleaner vacuuming a sofa cushion',
  },
  {
    src: '/images/auth/laptop.jpg',
    alt: 'Someone booking a service on a laptop',
  },
] as const;

/** Time each photo stays on screen. */
const SLIDE_DURATION = 5000;
/** Length of the swipe itself; the wrap snap is timed against this. */
const TRANSITION_MS = 700;

/**
 * The first slide is repeated at the end so advancing past the last photo keeps
 * sliding forward; once that clone is on screen we jump back to the real first
 * slide with the transition switched off, which is invisible to the viewer.
 */
const TRACK = [...SLIDES, SLIDES[0]];
const TOTAL = TRACK.length;
const SLIDE_PERCENT = 100 / TOTAL;

export function AuthBackgroundCarousel() {
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const reducedMotion = usePrefersReducedMotion();

  // Auto-advance. Restarting on every index change also gives a manually
  // selected slide its full time on screen.
  useEffect(() => {
    if (reducedMotion) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), SLIDE_DURATION);
    return () => clearTimeout(timer);
  }, [index, reducedMotion]);

  // Landed on the cloned first slide — snap back without animating.
  useEffect(() => {
    if (index !== TOTAL - 1) return;
    const timer = setTimeout(() => {
      setAnimate(false);
      setIndex(0);
    }, TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [index]);

  // Re-enable the transition only after the browser has painted the snap,
  // otherwise the jump back would animate too.
  useEffect(() => {
    if (animate) return;
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => setAnimate(true))
    );
    return () => cancelAnimationFrame(raf);
  }, [animate]);

  const activeDot = index % SLIDES.length;

  const goTo = useCallback((target: number) => {
    setAnimate(true);
    setIndex(target);
  }, []);

  return (
    <>
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div
          className="flex h-full"
          style={{
            width: `${TOTAL * 100}%`,
            transform: `translateX(-${index * SLIDE_PERCENT}%)`,
            transition: animate
              ? `transform ${TRANSITION_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`
              : 'none',
          }}
        >
          {TRACK.map((slide, i) => (
            <div
              key={`${slide.src}-${i}`}
              className="relative h-full shrink-0"
              style={{ width: `${SLIDE_PERCENT}%` }}
              aria-hidden={i !== index}
            >
              <Image
                src={slide.src}
                alt=""
                fill
                sizes="100vw"
                className="object-cover object-center"
                // All three load up front: they sit outside the visible area
                // until the track slides, so lazy loading would leave a blank
                // pane mid-swipe. Only the first is `priority`, to avoid three
                // high-priority requests competing on first paint.
                priority={i === 0}
                loading={i === 0 ? undefined : 'eager'}
              />
            </div>
          ))}
        </div>

        {/* Darker scrim in dark mode so the card doesn't glow against a bright photo. */}
        <div className="absolute inset-0 bg-black/20 dark:bg-black/55" />
      </div>

      {/* Position indicator — one dot per photo. */}
      <div
        className="absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5"
        role="tablist"
        aria-label="Background image"
      >
        {SLIDES.map((slide, i) => {
          const isActive = i === activeDot;
          return (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Show background ${i + 1} of ${SLIDES.length}`}
              onClick={() => goTo(i)}
              className="grid h-6 w-6 cursor-pointer place-items-center"
            >
              <span
                className={cn(
                  'rounded-full transition-all duration-500',
                  isActive
                    ? 'h-5 w-5 bg-white/90 shadow-[0_0_30px_10px_rgba(255,255,255,0.4)]'
                    : 'h-4 w-4 bg-white/30'
                )}
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
