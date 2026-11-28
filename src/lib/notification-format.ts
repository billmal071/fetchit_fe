/** Pure helpers for rendering notifications. */
import type { Notification } from '@/types/notifications';

/**
 * Returns `href` only when it is a same-origin in-app path. Rejects absolute
 * URLs, protocol-relative (`//evil.com`), backslash tricks (`/\evil.com`) and
 * anything with control characters, so a notification can never navigate off
 * site or run a `javascript:` URL.
 */
export function safeHref(href: string | null | undefined): string | null {
  if (typeof href !== 'string' || href.length === 0) return null;
  if (!href.startsWith('/')) return null;
  if (href.startsWith('//') || href.startsWith('/\\')) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(href)) return null;
  // Dot segments collapse during navigation: '/.//evil.com' -> '//evil.com'.
  try {
    const parsed = new URL(href, 'https://app.invalid');
    if (parsed.origin !== 'https://app.invalid' || parsed.pathname.startsWith('//')) return null;
  } catch {
    return null;
  }
  return href;
}

/**
 * Flattens infinite-query pages into one list. The backend pages by offset, so
 * a notification arriving between page loads shifts items and a later page can
 * repeat an earlier page's item. Each id appears once, at its first-seen
 * position. Which copy is shown: a read copy beats an unread one (read state
 * only moves unread -> read, so an unread copy is the stale one, e.g. read in
 * another tab between page loads); otherwise the later page's copy, being
 * fetched more recently. The badge comes from the unread-count query, not this.
 * Malformed pages (no `data` array) are skipped.
 */
export function flattenNotificationPages(
  pages: ReadonlyArray<{ data?: Notification[] } | null | undefined> | null | undefined
): Notification[] {
  const index = new Map<string, number>();
  const out: Notification[] = [];
  for (const page of pages ?? []) {
    if (!Array.isArray(page?.data)) continue;
    for (const item of page.data) {
      const at = index.get(item.id);
      if (at === undefined) {
        index.set(item.id, out.length);
        out.push(item);
      } else if (!(out[at].read && !item.read)) {
        out[at] = item;
      }
    }
  }
  return out;
}

/** Badge text for an unread count: hidden at 0, capped at "99+". */
export function badgeLabel(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const whole = Math.floor(count);
  if (whole <= 0) return null;
  return whole > 99 ? '99+' : String(whole);
}

/** Accessible name for the bell button. */
export function bellAriaLabel(count: number): string {
  const label = badgeLabel(count);
  if (!label) return 'Notifications';
  return `Notifications, ${label === '99+' ? 'more than 99' : label} unread`;
}

/** "just now", "5m ago", "3h ago", "2d ago", then a short date. */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '';
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return then.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    ...(then.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}
