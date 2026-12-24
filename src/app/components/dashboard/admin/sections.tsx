import {
  Activity,
  ClipboardList,
  LayoutGrid,
  ListChecks,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  ToggleRight,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface AdminSection {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  /** On the phone's bottom bar; the rest are under More. */
  primary?: boolean;
}

/** Every admin page after the dashboard, in menu order. The rail and the More page both use it. */
export const ADMIN_SECTIONS: AdminSection[] = [
  {
    id: 'users',
    label: 'Users',
    href: '/admin/users',
    icon: Users,
    description: 'Find an account, change its role, suspend or close it.',
    primary: true,
  },
  {
    id: 'verifications',
    label: 'Handyman verification',
    href: '/admin/verifications',
    icon: ShieldCheck,
    description: 'Check handymen’s documents and approve them.',
    primary: true,
  },
  {
    id: 'shoppers',
    label: 'Shopper applications',
    href: '/admin/shoppers',
    icon: ShoppingBag,
    description: 'Review people applying to be personal shoppers.',
  },
  {
    id: 'jobs',
    label: 'Handyman jobs',
    href: '/admin/jobs',
    icon: ClipboardList,
    description: 'Every job posted, who applied and who was hired.',
    primary: true,
  },
  {
    id: 'shopping',
    label: 'Shopping orders',
    href: '/admin/shopping',
    icon: ShoppingCart,
    description: 'Shopping lists, the offers on them and the orders they became.',
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    href: '/admin/catalogue',
    icon: Store,
    description: 'Handyman services, shopping categories, markets and extras.',
  },
  {
    id: 'waitlist',
    label: 'Waitlist',
    href: '/admin/waitlist',
    icon: ListChecks,
    description: 'People who signed up before launch and what they told us.',
  },
  {
    id: 'team',
    label: 'Admin team',
    href: '/admin/team',
    icon: UserCog,
    description: 'Who is an admin, and what each admin role can do.',
  },
  {
    id: 'activity',
    label: 'Activity log',
    href: '/admin/activity',
    icon: Activity,
    description: 'Who changed what, and when.',
  },
  {
    id: 'shopping-config',
    label: 'Shopping configuration',
    href: '/admin/shopping-config',
    icon: SlidersHorizontal,
    description: 'Fees, VAT and time limits for shopping orders.',
  },
  {
    id: 'feature-flags',
    label: 'Feature flags',
    href: '/admin/feature-flags',
    icon: ToggleRight,
    description: 'Turn parts of the app on or off.',
  },
];

export const MORE_ICON = LayoutGrid;
