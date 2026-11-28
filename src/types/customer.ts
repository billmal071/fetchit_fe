/**
 * Customer side of the handyman marketplace — the `/service-requests` routes.
 *
 * Shapes follow what `ServiceRequestsService` in fetchit_be actually returns
 * (Prisma rows with the includes listed per endpoint). Money columns are
 * Prisma Decimals, which arrive as strings; `lib/customer.ts` coerces them so
 * everything typed `number` here really is a number.
 */
import type { PaginationParams } from './api';
import type { ServiceCategory, ServiceRequestStatus } from './handyman';

export interface PublicUser {
  id: string;
  username?: string;
  avatar?: string;
  /** Only rendered for the handyman assigned to the job. */
  phone?: string;
  email?: string;
}

export interface CustomerHandymanProfile {
  id: string;
  userId: string;
  bio?: string;
  location?: string;
  hourlyRate?: number;
  yearsOfExperience?: number;
  verificationStatus?: string;
  user?: PublicUser;
}

export type ApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | (string & {});

/** GET /service-requests/:id/applications — includes `handymanProfile.user`. */
export interface CustomerApplication {
  id: string;
  serviceRequestId: string;
  handymanProfileId: string;
  status: ApplicationStatus;
  coverMessage?: string;
  proposedRate?: number;
  handymanProfile?: CustomerHandymanProfile;
  createdAt?: string;
}

export interface CustomerServiceRequest {
  id: string;
  customerId: string;
  categoryId: string;
  title: string;
  description: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  budgetMin?: number;
  budgetMax?: number;
  status: ServiceRequestStatus;
  assignedHandymanId?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  category?: ServiceCategory;
  assignedHandyman?: CustomerHandymanProfile | null;
  /** List endpoint only. */
  _count?: { applications: number };
}

/** POST /service-requests (and PATCH, minus `categoryId`). */
export interface CreateServiceRequestPayload {
  categoryId: string;
  title: string;
  description: string;
  location: string;
  latitude?: number;
  longitude?: number;
  budgetMin?: number;
  budgetMax?: number;
}

export type UpdateServiceRequestPayload = Partial<Omit<CreateServiceRequestPayload, 'categoryId'>>;

/** The statuses the backend accepts as a list filter. */
export type CustomerRequestFilter =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_CONFIRMATION'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CustomerRequestParams extends Pick<PaginationParams, 'page' | 'limit'> {
  status?: CustomerRequestFilter;
}
