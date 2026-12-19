/**
 * Types for the Handyman surface of the API.
 *
 * Shapes mirror `https://fetchit.83.136.251.3.sslip.io/docs-json`. The Swagger DTOs for
 * the list endpoints are under-annotated (`ServiceRequestResponseDto` only
 * declares id/customerId/title/description/status), so fields the backend
 * clearly persists — location, budget, category, the embedded customer — are
 * typed optional here and normalised in `lib/handyman-adapters.ts`.
 */

/** Envelope used by every paginated list endpoint. */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  success: true;
  message: string;
  data: T[];
  meta: PaginationMeta;
  timestamp: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

/** `filter` on GET /handyman/service-requests. Omit it for "everything assigned". */
export type ServiceRequestFilter = 'ongoing' | 'completed';

export interface AssignedRequestParams extends PaginationParams {
  filter?: ServiceRequestFilter;
}

/* -------------------------------------------------------------------------- */
/* Profile                                                                     */
/* -------------------------------------------------------------------------- */

// Matches the backend's VerificationStatus enum exactly (prisma/schema.prisma).
// Exported as a value too: onboarding and the profile page branch on specific
// statuses at runtime, not just in type positions.
export const VerificationStatus = {
  UNVERIFIED: 'UNVERIFIED',
  PROFILE_COMPLETE: 'PROFILE_COMPLETE',
  DOCUMENTS_SUBMITTED: 'DOCUMENTS_SUBMITTED',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
} as const;

export type VerificationStatus = (typeof VerificationStatus)[keyof typeof VerificationStatus];

/**
 * Join row as the API returns it in `profile.categories` (Prisma
 * `HandymanProfileCategory` with the category included). `handymanService`
 * flattens these before they reach the UI.
 */
export interface HandymanProfileCategoryRow {
  handymanProfileId?: string;
  categoryId: string;
  category?: ServiceCategory;
}

export interface HandymanProfile {
  id: string;
  userId: string;
  verificationStatus: VerificationStatus;
  bio?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  /**
   * Prisma `Decimal`, so the API serialises it as a **string** (`"5000"`),
   * not a number. Coerce before putting it in a numeric form field.
   */
  hourlyRate?: number | string;
  yearsOfExperience?: number;
  categoryIds?: string[];
  categories?: ServiceCategory[];
  rejectionReason?: string;
  user?: {
    id: string;
    username?: string;
    email?: string;
    avatar?: string;
    phone?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

/** PATCH /handyman/profile — every field optional. */
export interface UpdateProfilePayload {
  bio?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  hourlyRate?: number;
  yearsOfExperience?: number;
  categoryIds?: string[];
}

/** POST /handyman/profile/complete — bio, location, hourlyRate, categoryIds required. */
export interface CompleteProfilePayload extends UpdateProfilePayload {
  bio: string;
  location: string;
  hourlyRate: number;
  categoryIds: string[];
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  isActive?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Documents                                                                   */
/* -------------------------------------------------------------------------- */

// Exported as a value too: onboarding deletes/compares by specific types at
// runtime (e.g. DocumentType.SELFIE), not just in type positions.
export const DocumentType = {
  GOVERNMENT_ID: 'GOVERNMENT_ID',
  SELFIE: 'SELFIE',
  PROOF_OF_ADDRESS: 'PROOF_OF_ADDRESS',
} as const;

export type DocumentType = (typeof DocumentType)[keyof typeof DocumentType];

export type DocumentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface HandymanDocument {
  id: string;
  handymanProfileId: string;
  type: DocumentType;
  fileUrl: string;
  fileName?: string;
  status: DocumentStatus;
  rejectionReason?: string;
  createdAt?: string;
}

/** POST /handyman/documents/upload — the file is sent as multipart/form-data. */
export interface UploadDocumentPayload {
  type: DocumentType;
  file: File;
}

/* -------------------------------------------------------------------------- */
/* Service requests & applications                                             */
/* -------------------------------------------------------------------------- */

/**
 * Raw status strings the backend returns. Kept as a loose union so an
 * unexpected value degrades instead of throwing; `toUiStatus` handles mapping.
 */
export type ServiceRequestStatus =
  | 'OPEN'
  | 'PENDING'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  /** The handyman marked the job done; waiting for the customer to confirm. */
  | 'AWAITING_CONFIRMATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | (string & {});

export interface ServiceRequestCustomer {
  id?: string;
  username?: string;
  email?: string;
  avatar?: string;
  phone?: string;
}

export interface ServiceRequest {
  id: string;
  customerId: string;
  title: string;
  status: ServiceRequestStatus;
  description?: string;
  categoryId?: string;
  category?: ServiceCategory;
  location?: string;
  latitude?: number;
  longitude?: number;
  budgetMin?: number;
  budgetMax?: number;
  /** Distance in km, present on `/browse` when the profile has coordinates. */
  distance?: number;
  images?: string[];
  attachments?: string[];
  customer?: ServiceRequestCustomer;
  createdAt?: string;
  updatedAt?: string;
}

export type ApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | (string & {});
export type KnownApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface HandymanApplication {
  id: string;
  serviceRequestId: string;
  handymanProfileId: string;
  status: ApplicationStatus;
  coverMessage?: string;
  proposedRate?: number;
  serviceRequest?: ServiceRequest;
  createdAt?: string;
  updatedAt?: string;
}

/** POST /handyman/service-requests/{id}/apply — both fields optional per the spec. */
export interface ApplyPayload {
  coverMessage?: string;
  proposedRate?: number;
}

/* -------------------------------------------------------------------------- */
/* Dashboard                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * GET /handyman/dashboard. The spec documents no 200 schema, so the stat keys
 * are typed optional and every consumer must supply a fallback. `stats` is
 * accepted both flattened and nested — `selectDashboard` normalises it.
 */
export interface HandymanDashboardStats {
  /** What `GET /handyman/dashboard` actually returns today (ASSIGNED + IN_PROGRESS). */
  ongoingCount?: number;
  /** What `GET /handyman/dashboard` actually returns today. */
  completedCount?: number;
  activeJobs?: number;
  jobsCompleted?: number;
  completedJobs?: number;
  totalEarnings?: number;
  earnings?: number;
  rating?: number;
  averageRating?: number;
  pendingApplications?: number;
}

export interface HandymanDashboard extends HandymanDashboardStats {
  stats?: HandymanDashboardStats;
  profile?: HandymanProfile;
  verificationStatus?: VerificationStatus;
  newRequests?: ServiceRequest[];
  recentRequests?: ServiceRequest[];
  serviceRequests?: ServiceRequest[];
}

/** Flattened, always-defined view the UI renders from. */
export interface DashboardView {
  activeJobs: number;
  jobsCompleted: number;
  earnings: number;
  rating: number;
  verificationStatus: VerificationStatus;
  newRequests: ServiceRequest[];
  profile?: HandymanProfile;
}
