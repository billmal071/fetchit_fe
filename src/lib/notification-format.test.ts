import {
  badgeLabel,
  bellAriaLabel,
  flattenNotificationPages,
  formatRelativeTime,
  safeHref,
} from './notification-format';
import type { Notification } from '@/types/notifications';

describe('safeHref dot-segment redirects', () => {
  it.each(['/.//evil.com', '/a/..//evil.com'])('rejects %s', (href) => {
    expect(safeHref(href)).toBeNull();
  });
  it('still allows ordinary paths', () => {
    expect(safeHref('/ok?x=1#y')).toBe('/ok?x=1#y');
    expect(safeHref('/shopper/dashboard')).toBe('/shopper/dashboard');
  });
});

describe('safeHref', () => {
  it('allows same-origin relative paths', () => {
    expect(safeHref('/shopper/orders/1')).toBe('/shopper/orders/1');
    expect(safeHref('/customer?tab=a#x')).toBe('/customer?tab=a#x');
  });

  it.each([
    null,
    undefined,
    '',
    'orders/1',
    'https://evil.com',
    'http://evil.com/x',
    '//evil.com',
    '/\\evil.com',
    'javascript:alert(1)',
    '/ok\nhttps://evil',
    '/a\\b',
  ])('rejects %p', (value) => {
    expect(safeHref(value as string | null | undefined)).toBeNull();
  });
});

describe('badgeLabel', () => {
  it('hides at zero or invalid', () => {
    expect(badgeLabel(0)).toBeNull();
    expect(badgeLabel(-3)).toBeNull();
    expect(badgeLabel(NaN)).toBeNull();
  });
  it('shows the count and caps at 99+', () => {
    expect(badgeLabel(1)).toBe('1');
    expect(badgeLabel(99)).toBe('99');
    expect(badgeLabel(100)).toBe('99+');
  });
});

describe('bellAriaLabel', () => {
  it('includes the unread count', () => {
    expect(bellAriaLabel(0)).toBe('Notifications');
    expect(bellAriaLabel(3)).toBe('Notifications, 3 unread');
    expect(bellAriaLabel(250)).toBe('Notifications, more than 99 unread');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it('formats recent times', () => {
    expect(formatRelativeTime(ago(10_000), now)).toBe('just now');
    expect(formatRelativeTime(ago(5 * 60_000), now)).toBe('5m ago');
    expect(formatRelativeTime(ago(3 * 3_600_000), now)).toBe('3h ago');
    expect(formatRelativeTime(ago(2 * 86_400_000), now)).toBe('2d ago');
  });
  it('treats future timestamps as just now', () => {
    expect(formatRelativeTime(ago(-5000), now)).toBe('just now');
  });
  it('falls back to a date after a week and to empty for garbage', () => {
    expect(formatRelativeTime(ago(30 * 86_400_000), now)).toMatch(/May/);
    expect(formatRelativeTime('nope', now)).toBe('');
  });
});

describe('flattenNotificationPages', () => {
  const n = (id: string) => ({ id }) as Notification;

  it('returns [] for no pages', () => {
    expect(flattenNotificationPages(undefined)).toEqual([]);
    expect(flattenNotificationPages([])).toEqual([]);
    expect(flattenNotificationPages([{ data: [] }])).toEqual([]);
  });

  it('concatenates pages in order', () => {
    const out = flattenNotificationPages([{ data: [n('a'), n('b')] }, { data: [n('c')] }]);
    expect(out.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('keeps one entry per id, in first-seen order, when pages overlap', () => {
    const out = flattenNotificationPages([
      { data: [n('a'), n('b')] },
      { data: [n('b'), n('c')] },
      { data: [n('c'), n('d')] },
    ]);
    expect(out.map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  describe('duplicate ids with differing read state', () => {
    const r = (id: string, read: boolean, readAt: string | null = null) =>
      ({ id, read, readAt }) as Notification;
    const at = '2024-01-01T00:00:00.000Z';

    it('unread on page 1, read on page 2: the read copy wins, position stays', () => {
      const out = flattenNotificationPages([
        { data: [r('a', false), r('b', false)] },
        { data: [r('b', true, at), r('c', false)] },
      ]);
      expect(out.map((i) => i.id)).toEqual(['a', 'b', 'c']);
      expect(out[1]).toMatchObject({ read: true, readAt: at });
    });

    it('read on page 1, unread on page 2: stays read (read never reverts)', () => {
      const out = flattenNotificationPages([
        { data: [r('a', false), r('b', true, at)] },
        { data: [r('b', false), r('c', false)] },
      ]);
      expect(out.map((i) => i.id)).toEqual(['a', 'b', 'c']);
      expect(out[1]).toMatchObject({ read: true, readAt: at });
    });

    it('same read state: the later (fresher) page copy wins', () => {
      const first = { ...r('b', false), title: 'old' } as Notification;
      const later = { ...r('b', false), title: 'new' } as Notification;
      const out = flattenNotificationPages([{ data: [first] }, { data: [later] }]);
      expect(out).toHaveLength(1);
      expect(out[0].title).toBe('new');
    });
  });

  it('skips malformed pages', () => {
    const pages = [
      { data: [n('a')] },
      null,
      undefined,
      {},
      { data: 'nope' },
      { data: [n('b')] },
    ] as unknown as Parameters<typeof flattenNotificationPages>[0];
    expect(flattenNotificationPages(pages).map((i) => i.id)).toEqual(['a', 'b']);
  });
});
