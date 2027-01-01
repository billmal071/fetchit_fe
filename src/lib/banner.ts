import type { VerificationStatus } from '@/types/handyman';
import type { ShopperAccountState } from '@/types/shopper';

export interface BannerContent {
  subtitle: string;
  /** Why an application was turned down, as written by the reviewer. */
  reason?: string;
  cta?: string;
  /** Where the CTA goes. A CTA without one renders disabled. */
  href?: string;
}

const HANDYMAN_FORM = '/onboarding/personal-details?type=handyman';
const SHOPPER_FORM = '/shopper/onboarding';

const PENDING: BannerContent = {
  subtitle: 'Your documents are with our team — we’ll let you know as soon as they’re reviewed',
  cta: 'Pending Review',
};

const HANDYMAN: Record<VerificationStatus, BannerContent> = {
  UNVERIFIED: {
    subtitle: 'Complete your verification to start receiving service requests',
    cta: 'Complete Profile',
    href: HANDYMAN_FORM,
  },
  PROFILE_COMPLETE: {
    subtitle: 'Upload your documents to finish verification and start receiving service requests',
    cta: 'Upload Documents',
    href: HANDYMAN_FORM,
  },
  DOCUMENTS_SUBMITTED: PENDING,
  VERIFIED: {
    subtitle: 'You’re verified. Keep your profile up to date so customers choose you',
    cta: 'View Profile',
    href: '/handymen/profile',
  },
  REJECTED: {
    subtitle:
      'Your verification was rejected. To resubmit, check your details, replace any rejected profile picture or government ID, then submit.',
    cta: 'Resubmit Verification',
    href: HANDYMAN_FORM,
  },
};

const UNFINISHED_SHOPPER: BannerContent = {
  subtitle: 'Complete your verification to start receiving shopping requests',
  cta: 'Complete Profile',
  href: SHOPPER_FORM,
};

const SHOPPER: Record<ShopperAccountState, BannerContent> = {
  REGISTERED: UNFINISHED_SHOPPER,
  ONBOARDING: UNFINISHED_SHOPPER,
  VERIFICATION_PENDING: PENDING,
  VERIFICATION_REQUIRES_UPDATE: {
    subtitle:
      'Your application wasn’t approved. To resubmit, open the application, make the changes and submit it again.',
    cta: 'Update Application',
    href: SHOPPER_FORM,
  },
  APPROVED: { subtitle: 'You’re approved. Shopping requests reach you while you’re online' },
  SUSPENDED: { subtitle: 'Your account is suspended. Contact support to resolve this.' },
  DEACTIVATED: { subtitle: 'This account is deactivated.' },
};

export function handymanBanner(status: VerificationStatus, rejectionReason?: string): BannerContent {
  const content = HANDYMAN[status] ?? HANDYMAN.UNVERIFIED;
  return status === 'REJECTED' ? { ...content, reason: rejectionReason } : content;
}

export function shopperBanner(state: ShopperAccountState, rejectionReason?: string): BannerContent {
  const content = SHOPPER[state] ?? SHOPPER.REGISTERED;
  return state === 'VERIFICATION_REQUIRES_UPDATE'
    ? { ...content, reason: rejectionReason }
    : content;
}
