/** Public pages linked from several places. */
export const SITE_LINKS = {
  about: '/landing#about',
  howItWorks: '/landing#how-it-works',
  faq: '/landing#faqs',
  terms: '/legal/terms',
  privacy: '/legal/privacy',
  help: '/help',
} as const;

/** Set NEXT_PUBLIC_SUPPORT_EMAIL to show a contact address. Blank until there is a real inbox. */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;
