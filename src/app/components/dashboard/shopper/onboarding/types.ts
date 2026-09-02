/**
 * Shopper onboarding draft + the option lists the form is built from.
 *
 * The taxonomies here are placeholders for server-configured lookups:
 * `/shopper/categories` and `/shopper/locations` replace them once the API
 * exposes them, at which point these constants become the fallback rather than
 * the source.
 */

export const TOTAL_STEPS = 7;

export interface ShopperOnboardingDraft {
  // Step 1 — Personal Details (account setup + profile, merged)
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  state: string;
  city: string;
  area: string;
  bio: string;
  experience: string;

  // Step 2 — Shopping Preferences (categories + locations + extra services)
  categories: string[];
  otherCategory: string;
  expertise: string[];
  locationState: string;
  locationCity: string;
  market: string;
  locations: string[];
  travelPreference: string;
  /**
   * Whether the shopper is willing to perform extra services when a customer
   * asks for one. They do not choose which services or set a price — Fetchit
   * configures the catalogue and the fee (PRD §16).
   */
  offersExtraServices: boolean;

  // Step 3 — Availability
  availableForShopping: boolean;
  workingDays: string[];
  startTime: string;
  endTime: string;
  availabilityPreference: string;

  // Step 4 — Identity Verification
  idType: string;
  idNumber: string;
  idDocumentName: string;
  selfieName: string;
  additionalDocumentNames: string[];

  // Step 5 — Payout Information
  bankName: string;
  accountNumber: string;
  accountName: string;
  bankVerified: boolean;
  payoutMethod: string;

  // Step 6 — Review
  confirmAccurate: boolean;
  agreeTerms: boolean;
}

export const EMPTY_DRAFT: ShopperOnboardingDraft = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  dateOfBirth: '',
  gender: '',
  address: '',
  state: '',
  city: '',
  area: '',
  bio: '',
  experience: '',
  categories: [],
  otherCategory: '',
  expertise: [],
  locationState: '',
  locationCity: '',
  market: '',
  locations: [],
  travelPreference: '',
  offersExtraServices: false,
  availableForShopping: true,
  workingDays: [],
  startTime: '',
  endTime: '',
  availabilityPreference: '',
  idType: '',
  idNumber: '',
  idDocumentName: '',
  selfieName: '',
  additionalDocumentNames: [],
  bankName: '',
  accountNumber: '',
  accountName: '',
  bankVerified: false,
  payoutMethod: '',
  confirmAccurate: false,
  agreeTerms: false,
};

export const STEP_META: Array<{ title: string; subtitle: string }> = [
  { title: 'Personal Details', subtitle: 'Set up your account and profile' },
  { title: 'Shopping Preferences', subtitle: 'What and where you can shop' },
  { title: 'Availability', subtitle: 'When can you shop?' },
  { title: 'Identity Verification', subtitle: 'Verify your identity' },
  { title: 'Payout Information', subtitle: 'Where your earnings are paid' },
  { title: 'Review Application', subtitle: 'Check everything before submitting' },
  { title: 'Application Submitted', subtitle: 'What happens next' },
];

/** Convenience for the full name, which is no longer stored separately. */
export function fullNameOf(draft: ShopperOnboardingDraft): string {
  return [draft.firstName, draft.lastName].filter(Boolean).join(' ').trim();
}

/* -------------------------------------------------------------------------- */
/* Option lists                                                                */
/* -------------------------------------------------------------------------- */

export const EXPERIENCE_OPTIONS = [
  'Less than 1 year',
  '1–2 years',
  '3–5 years',
  '5+ years',
];

export const GENDER_OPTIONS = ['Female', 'Male', 'Prefer not to say'];

/**
 * Top-level shopping categories. Deliberately the broad groups — a shopper
 * picks "Food & Groceries", not "Fresh Produce" — so matching stays coarse and
 * the list stays short.
 */
export const SHOPPING_CATEGORIES = [
  'Food & Groceries',
  'Fashion',
  'Home Appliances',
  'Electronics',
  'Beauty & Personal Care',
  'Other',
];

export const EXAMPLE_LOCATIONS = [
  'Balogun Market',
  'Mile 12 Market',
  'Computer Village',
  'Mushin Market',
  'Yaba',
  'Ikeja',
  'Lekki',
];

export const TRAVEL_OPTIONS = [
  'Up to 5 km',
  'Up to 10 km',
  'Up to 20 km',
  'Anywhere within my city',
];

export const WORKING_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const AVAILABILITY_PREFERENCES = ['Flexible Schedule', 'Fixed Schedule'];

export const ID_TYPES = [
  'National ID',
  'Driver’s Licence',
  'International Passport',
  'Other Approved Government ID',
];

export const PAYOUT_METHODS = ['Bank Transfer', 'Fetchit Wallet'];

/** Mirrors ShopperAccountState for display on the verification steps. */
export const VERIFICATION_STATUSES = [
  'Not Submitted',
  'Submitted',
  'Under Review',
  'Approved',
  'Requires Update',
  'Rejected',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/** Weekday label → the API's enum value. */
export function toWeekdayEnum(day: string): string {
  return day.toUpperCase();
}

/* -------------------------------------------------------------------------- */
/* Completeness                                                                */
/* -------------------------------------------------------------------------- */

/**
 * What a step still needs. Nothing here blocks navigation — a shopper can skip
 * ahead and come back — it only drives the "outstanding" hints and the final
 * submit check.
 */
export function missingFor(step: number, draft: ShopperOnboardingDraft): string[] {
  switch (step) {
    case 1: {
      const missing: string[] = [];
      if (!draft.firstName.trim() || !draft.lastName.trim()) missing.push('your name');
      if (!draft.email.trim()) missing.push('email address');
      if (!draft.phone.trim()) missing.push('phone number');
      if (draft.bio.trim().length < 10) missing.push('a short bio');
      if (!draft.experience) missing.push('shopping experience');
      return missing;
    }
    case 2: {
      const missing: string[] = [];
      if (draft.categories.length === 0) missing.push('what you can shop for');
      if (draft.locations.length === 0 && !draft.market.trim())
        missing.push('at least one market');
      return missing;
    }
    case 3:
      return draft.workingDays.length === 0 ? ['your working days'] : [];
    case 4: {
      const missing: string[] = [];
      if (!draft.idType) missing.push('ID type');
      if (!draft.idNumber.trim()) missing.push('ID number');
      return missing;
    }
    case 5: {
      const missing: string[] = [];
      if (!draft.bankName.trim()) missing.push('bank name');
      if (!/^\d{10}$/.test(draft.accountNumber.trim())) missing.push('a 10-digit account number');
      return missing;
    }
    default:
      return [];
  }
}

/** Steps 1–5 that are still incomplete, for the review step. */
export function incompleteSteps(draft: ShopperOnboardingDraft): number[] {
  return [1, 2, 3, 4, 5].filter((step) => missingFor(step, draft).length > 0);
}
