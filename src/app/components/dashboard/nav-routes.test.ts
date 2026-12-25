/**
 * Every sidebar href must resolve to a page under src/app, so a nav item can
 * never 404. Entries flagged `comingSoon` are rendered as non-links and skipped.
 */
import { existsSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { isValidElement } from 'react';
import type { ReactElement } from 'react';
import { DashboardRail } from './shell/dashboard-rail';
import { Sidebar as HandymanSidebar } from './handymen/sidebar';
import { ShopperSidebar } from './shopper/sidebar';
import { CustomerSidebar } from './customer/sidebar';
import { AdminSidebar } from './admin/sidebar';
import type { RailItem } from './shell/dashboard-rail';

const APP_DIR = join(process.cwd(), 'src', 'app');

/**
 * All public page routes under src/app as segment arrays. Route groups `(x)` and
 * parallel slots `@x` add no URL segment; private folders `_x` are not routed at all.
 */
function collectPages(dir = APP_DIR, segments: string[] = [], out: string[][] = []): string[][] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name.startsWith('_')) continue;
      const segment = /^\(.*\)$/.test(name) || name.startsWith('@') ? [] : [name];
      collectPages(full, [...segments, ...segment], out);
    } else if (/^page\.(tsx|ts|jsx|js)$/.test(name)) {
      out.push(segments);
    }
  }
  return out;
}

const PAGES = collectPages();

function matches(page: string[], parts: string[]): boolean {
  const [seg, ...rest] = page;
  if (seg === undefined) return parts.length === 0;
  if (/^\[\[\.\.\..+\]\]$/.test(seg)) return true; // optional catch-all: zero or more
  if (/^\[\.\.\..+\]$/.test(seg)) return parts.length >= 1; // catch-all: one or more
  if (parts.length === 0) return false;
  if (/^\[.+\]$/.test(seg) || seg === parts[0]) return matches(rest, parts.slice(1));
  return false;
}

function routeExists(href: string): boolean {
  const parts = href.split('/').filter(Boolean);
  return PAGES.some((page) => matches(page, parts));
}

/** Calls the sidebar component and reads the items it hands to DashboardRail. */
function railItems(Component: () => unknown): RailItem[] {
  const element = Component() as ReactElement<{ items: RailItem[]; bottomItems?: RailItem[] }>;
  if (!isValidElement(element) || element.type !== DashboardRail) {
    throw new Error('sidebar did not render a DashboardRail');
  }
  return [...element.props.items, ...(element.props.bottomItems ?? [])];
}

describe('sidebar routes', () => {
  it('finds pages on disk (guards the walker itself)', () => {
    expect(existsSync(APP_DIR)).toBe(true);
    expect(routeExists('/handymen/services')).toBe(true);
    expect(routeExists('/handymen/definitely-missing')).toBe(false);
    expect(routeExists('/handymen/services/extra')).toBe(false);
    expect(matches(['help', '[...slug]'], ['help'])).toBe(false);
    expect(matches(['help', '[...slug]'], ['help', 'a', 'b'])).toBe(true);
    expect(matches(['help', '[[...slug]]'], ['help'])).toBe(true);
    expect(matches(['help', '[slug]'], ['help', 'a', 'b'])).toBe(false);
  });

  it.each([
    ['handyman', HandymanSidebar],
    ['shopper', ShopperSidebar],
    ['customer', CustomerSidebar],
    ['admin', AdminSidebar],
  ])('%s sidebar links only to existing pages', (_name, Component) => {
    const items = railItems(Component);
    expect(items.length).toBeGreaterThan(0);
    for (const item of items.filter((i) => !i.comingSoon)) {
      expect({ href: item.href, exists: routeExists(item.href) }).toEqual({
        href: item.href,
        exists: true,
      });
    }
  });

  it('no sidebar exposes a Chat entry (chat is mock data; the API has no chat module)', () => {
    for (const Component of [HandymanSidebar, ShopperSidebar, CustomerSidebar, AdminSidebar]) {
      expect(railItems(Component).some((i) => /chat/i.test(i.label))).toBe(false);
    }
  });
});
