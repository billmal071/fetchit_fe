'use client';

import { HomeIcon } from '@/app/components/dashboard/handymen/nav-icons';
import { DashboardRail, type RailItem } from '@/app/components/dashboard/shell/dashboard-rail';
import { permissionForPath } from '@/lib/admin-console';
import type { AdminPermission } from '@/types/admin-console';
import { ADMIN_SECTIONS, MORE_ICON as MoreIcon } from './sections';

// A step smaller than the other rails: this one has twice as many entries.
const ICON = 'h-6 w-6 xl:h-7 xl:w-7 transition-colors';

const ITEMS: RailItem[] = [
  {
    id: 'home',
    label: 'Dashboard',
    href: '/admin',
    icon: (a) => <HomeIcon className={ICON} active={a} />,
  },
  ...ADMIN_SECTIONS.map(({ id, label, href, icon: Icon, primary }) => ({
    id,
    label,
    href,
    icon: () => <Icon className={ICON} strokeWidth={1.5} />,
    hideOnMobile: !primary,
  })),
  {
    id: 'more',
    label: 'More',
    href: '/admin/menu',
    icon: () => <MoreIcon className={ICON} strokeWidth={1.5} />,
    hideOnDesktop: true,
  },
];

interface AdminSidebarProps {
  /** Hides the sections this admin's role doesn't include. */
  can?: (permission: AdminPermission) => boolean;
}

export function AdminSidebar({ can = () => true }: AdminSidebarProps) {
  const items = ITEMS.filter((item) => {
    const permission = permissionForPath(item.href);
    return !permission || can(permission);
  });
  // On a phone, a section without its own button is highlighted as More.
  return <DashboardRail items={items} fallbackId="more" compact />;
}
