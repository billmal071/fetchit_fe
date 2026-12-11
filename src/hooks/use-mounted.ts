import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` during SSR and the hydration render, `true` afterwards. Use it to
 * defer client-only values (e.g. next-themes' resolved theme) without a
 * hydration mismatch and without setState-in-effect.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
