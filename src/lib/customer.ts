import { apiClient } from './api-client';
import { toNumber } from './handyman-adapters';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateServiceRequestPayload,
  CustomerApplication,
  CustomerHandymanProfile,
  CustomerRequestParams,
  CustomerServiceRequest,
  UpdateServiceRequestPayload,
} from '@/types/customer';

/* -------------------------------------------------------------------------- */
/* Decimal coercion                                                            */
/* -------------------------------------------------------------------------- */

// Prisma serialises Decimal columns as strings ("5000.00"). Normalise once
// here so every screen can treat money as a number.

function normaliseProfile(
  profile: CustomerHandymanProfile | null | undefined
): CustomerHandymanProfile | null | undefined {
  if (!profile) return profile;
  return { ...profile, hourlyRate: toNumber(profile.hourlyRate) };
}

function normaliseRequest(request: CustomerServiceRequest): CustomerServiceRequest {
  return {
    ...request,
    budgetMin: toNumber(request.budgetMin),
    budgetMax: toNumber(request.budgetMax),
    assignedHandyman: normaliseProfile(request.assignedHandyman),
  };
}

function normaliseApplication(application: CustomerApplication): CustomerApplication {
  return {
    ...application,
    proposedRate: toNumber(application.proposedRate),
    handymanProfile: normaliseProfile(application.handymanProfile) ?? undefined,
  };
}

function toQuery(params: CustomerRequestParams): Record<string, string> {
  return Object.entries(params).reduce<Record<string, string>>((acc, [key, value]) => {
    if (value !== undefined && value !== '') acc[key] = String(value);
    return acc;
  }, {});
}

/**
 * Every endpoint under `/service-requests` — the customer half of the
 * handyman marketplace. All are bearer-guarded and CUSTOMER-only.
 */
export const customerService = {
  /** GET /service-requests — the caller's own requests, newest first. */
  async listRequests(
    params: CustomerRequestParams = {}
  ): Promise<PaginatedResponse<CustomerServiceRequest>> {
    const response = await apiClient.get<PaginatedResponse<CustomerServiceRequest>>(
      '/service-requests',
      { auth: true, params: toQuery(params) }
    );
    return { ...response, data: (response.data ?? []).map(normaliseRequest) };
  },

  /** GET /service-requests/:id */
  async getRequest(id: string): Promise<CustomerServiceRequest> {
    const response = await apiClient.get<ApiSuccessResponse<CustomerServiceRequest>>(
      `/service-requests/${id}`,
      { auth: true }
    );
    return normaliseRequest(response.data);
  },

  /** POST /service-requests */
  async createRequest(data: CreateServiceRequestPayload): Promise<CustomerServiceRequest> {
    const response = await apiClient.post<ApiSuccessResponse<CustomerServiceRequest>>(
      '/service-requests',
      data,
      { auth: true }
    );
    return normaliseRequest(response.data);
  },

  /** PATCH /service-requests/:id — only while the request is OPEN. */
  async updateRequest(
    id: string,
    data: UpdateServiceRequestPayload
  ): Promise<CustomerServiceRequest> {
    const response = await apiClient.patch<ApiSuccessResponse<CustomerServiceRequest>>(
      `/service-requests/${id}`,
      data,
      { auth: true }
    );
    return normaliseRequest(response.data);
  },

  /** DELETE /service-requests/:id — cancels; the row is kept as CANCELLED. */
  async cancelRequest(id: string): Promise<CustomerServiceRequest> {
    const response = await apiClient.delete<ApiSuccessResponse<CustomerServiceRequest>>(
      `/service-requests/${id}`,
      { auth: true }
    );
    return normaliseRequest(response.data);
  },

  /** GET /service-requests/:id/applications — newest first. */
  async getApplications(id: string): Promise<CustomerApplication[]> {
    const response = await apiClient.get<ApiSuccessResponse<CustomerApplication[]>>(
      `/service-requests/${id}/applications`,
      { auth: true }
    );
    return (response.data ?? []).map(normaliseApplication);
  },

  /** PATCH /service-requests/:id/applications/:appId/accept — assigns the handyman. */
  async acceptApplication(requestId: string, appId: string): Promise<CustomerServiceRequest> {
    const response = await apiClient.patch<ApiSuccessResponse<CustomerServiceRequest>>(
      `/service-requests/${requestId}/applications/${appId}/accept`,
      undefined,
      { auth: true }
    );
    return normaliseRequest(response.data);
  },

  /** PATCH /service-requests/:id/applications/:appId/reject */
  async rejectApplication(requestId: string, appId: string): Promise<CustomerApplication> {
    const response = await apiClient.patch<ApiSuccessResponse<CustomerApplication>>(
      `/service-requests/${requestId}/applications/${appId}/reject`,
      undefined,
      { auth: true }
    );
    return normaliseApplication(response.data);
  },

  /** PATCH /service-requests/:id/complete — customer confirms a job the handyman marked done (AWAITING_CONFIRMATION → COMPLETED). */
  async confirmCompletion(id: string): Promise<CustomerServiceRequest> {
    const response = await apiClient.patch<ApiSuccessResponse<CustomerServiceRequest>>(
      `/service-requests/${id}/complete`,
      undefined,
      { auth: true }
    );
    return normaliseRequest(response.data);
  },
};
