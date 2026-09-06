/**
 * Types mirroring the backend handyman verification domain.
 *
 * The verification flow is a strict three-step state machine on the backend:
 *   1. POST /handyman/profile/complete   UNVERIFIED           -> PROFILE_COMPLETE
 *   2. POST /handyman/documents/upload   (at least one document)
 *   3. POST /handyman/documents/submit   PROFILE_COMPLETE|REJECTED -> DOCUMENTS_SUBMITTED
 *
 * Calling them out of order returns 400 INVALID_VERIFICATION_TRANSITION.
 */

export const VerificationStatus = {
  UNVERIFIED: 'UNVERIFIED',
  PROFILE_COMPLETE: 'PROFILE_COMPLETE',
  DOCUMENTS_SUBMITTED: 'DOCUMENTS_SUBMITTED',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
} as const;

export type VerificationStatus = (typeof VerificationStatus)[keyof typeof VerificationStatus];

export const DocumentType = {
  GOVERNMENT_ID: 'GOVERNMENT_ID',
  SELFIE: 'SELFIE',
  PROOF_OF_ADDRESS: 'PROOF_OF_ADDRESS',
} as const;

export type DocumentType = (typeof DocumentType)[keyof typeof DocumentType];

export type DocumentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HandymanProfile {
  id: string;
  userId: string;
  bio?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  /**
   * Prisma `Decimal`, so the API serialises it as a **string** (`"5000"`), not a
   * number. Coerce before putting it in a numeric form field.
   */
  hourlyRate?: number | string | null;
  yearsOfExperience?: number | null;
  verificationStatus: VerificationStatus;
  createdAt?: string;
  updatedAt?: string;
  /** Present on some responses; shape varies by endpoint. */
  categories?: Array<{ category: ServiceCategory }>;
  user?: Record<string, unknown>;
}

export interface HandymanDocument {
  id: string;
  handymanProfileId: string;
  type: DocumentType;
  fileUrl: string;
  fileName?: string;
  status: DocumentStatus;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Body for `POST /handyman/profile/complete`.
 *
 * The backend `ValidationPipe` runs with `whitelist + forbidNonWhitelisted`, so
 * sending any field not listed here is a 400 — do not spread extra form state in.
 */
export interface CompleteProfilePayload {
  bio: string;
  location: string;
  hourlyRate: number;
  categoryIds: string[];
  latitude?: number;
  longitude?: number;
  yearsOfExperience?: number;
}

/** Body for `PATCH /handyman/profile` — every field of the complete payload is optional. */
export type UpdateProfilePayload = Partial<CompleteProfilePayload>;
