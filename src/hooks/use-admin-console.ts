'use client';

import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminKeys } from '@/hooks/use-admin';
import { adminConsoleService } from '@/lib/admin-console';
import type { ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/handyman';
import type {
  AccountRole,
  AdminListParams,
  AdminPermission,
  AdminRole,
  CatalogueKind,
  CataloguePayload,
  OverviewDays,
} from '@/types/admin-console';

const key = (...parts: unknown[]) => [...adminKeys.all, 'console', ...parts] as const;

// Lives outside adminKeys.all: a refused page purges those, and losing this answer too would
// take the whole console back to its loading screen.
const ACCESS_KEY = ['access', 'admin-permissions'] as const;

/** An HTTP error won't fix itself and every page has its own Try again; retry the network only. */
const retry = (count: number, error: ApiError) => !error?.statusCode && count < 2;

/* -------------------------------------------------------------------------- */
/* Access                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * What the signed-in admin may do. It only decides what to show: the API checks every request,
 * so when the answer can't be loaded everything is shown rather than nothing. A failed re-check
 * keeps the last answer.
 */
export function useAdminAccess(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ACCESS_KEY,
    queryFn: adminConsoleService.access,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
    retry,
    enabled,
  });
  const { data: access, refetch } = query;
  const can = useCallback(
    (permission: AdminPermission) => !access || access.permissions.includes(permission),
    [access]
  );
  /** Re-checks an answer already given; the first load is left to the query itself. */
  const refresh = useCallback(() => {
    if (queryClient.getQueryData(ACCESS_KEY)) void refetch({ cancelRefetch: false });
  }, [queryClient, refetch]);
  return { access, can, isLoading: query.isLoading, refresh };
}

/* -------------------------------------------------------------------------- */
/* Reading                                                                     */
/* -------------------------------------------------------------------------- */

function useAdminList<T>(
  name: string,
  fetcher: (params: AdminListParams) => Promise<PaginatedResponse<T>>,
  params: AdminListParams,
  enabled = true
) {
  return useQuery<PaginatedResponse<T>, ApiError>({
    queryKey: key(name, 'list', params),
    queryFn: () => fetcher(params),
    placeholderData: (previous) => previous,
    retry,
    enabled,
  });
}

function useAdminRecord<T>(name: string, fetcher: (id: string) => Promise<T>, id: string) {
  return useQuery<T, ApiError>({
    queryKey: key(name, 'detail', id),
    queryFn: () => fetcher(id),
    enabled: Boolean(id),
    retry,
  });
}

export const useAdminOverview = (days: OverviewDays) =>
  useQuery({
    queryKey: key('overview', days),
    queryFn: () => adminConsoleService.overview(days),
    placeholderData: (previous) => previous,
    retry,
  });

export const useAdminUsers = (params: AdminListParams) =>
  useAdminList('users', adminConsoleService.users, params);
export const useAdminUser = (id: string) => useAdminRecord('users', adminConsoleService.user, id);

export const useAdminJobs = (params: AdminListParams) =>
  useAdminList('jobs', adminConsoleService.jobs, params);
export const useAdminJob = (id: string) => useAdminRecord('jobs', adminConsoleService.job, id);

export const useAdminShoppingLists = (params: AdminListParams) =>
  useAdminList('shopping-lists', adminConsoleService.shoppingRequests, params);
export const useAdminShoppingList = (id: string) =>
  useAdminRecord('shopping-lists', adminConsoleService.shoppingRequest, id);

export const useAdminOrders = (params: AdminListParams) =>
  useAdminList('orders', adminConsoleService.shoppingOrders, params);
export const useAdminOrder = (id: string) =>
  useAdminRecord('orders', adminConsoleService.shoppingOrder, id);

export const useAdminWaitlist = (params: AdminListParams) =>
  useAdminList('waitlist', adminConsoleService.waitlist, params);

export const useAuditLogs = (params: AdminListParams, enabled = true) =>
  useAdminList('audit', adminConsoleService.auditLogs, params, enabled);
export const useAuditActions = () =>
  useQuery({ queryKey: key('audit-actions'), queryFn: adminConsoleService.auditActions, retry });

export const useCatalogue = (kind: CatalogueKind) =>
  useQuery({
    queryKey: key('catalogue', kind),
    queryFn: () => adminConsoleService.catalogue(kind),
    retry,
  });

export const useAdminTeam = () =>
  useQuery({ queryKey: key('team'), queryFn: adminConsoleService.team, retry });

/* -------------------------------------------------------------------------- */
/* Changing                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Every change here moves counts, lists and the activity log at once, so a success refreshes all
 * admin data. Errors are toasted and rethrown, which keeps a dialog open with its text.
 */
function useAdminChange<TVars>(mutationFn: (vars: TVars) => Promise<unknown>, success: string) {
  const queryClient = useQueryClient();
  return useMutation<unknown, ApiError, TVars>({
    mutationFn,
    onSuccess: () => {
      toast.success(success);
      return queryClient.invalidateQueries({ queryKey: adminKeys.all });
    },
    onError: (error) => {
      toast.error(error.message || 'That didn’t work. Please try again.');
      // Usually someone else changed it first: show what it is now.
      if (error.statusCode === 409) void queryClient.invalidateQueries({ queryKey: key() });
    },
  });
}

export const useSuspendUser = (id: string) =>
  useAdminChange(
    (reason: string) => adminConsoleService.suspendUser(id, reason),
    'Account suspended'
  );
export const useReactivateUser = (id: string) =>
  useAdminChange<void>(() => adminConsoleService.reactivateUser(id), 'Account reactivated');
export const useChangeUserRole = (id: string) =>
  useAdminChange(
    (role: AccountRole) => adminConsoleService.changeUserRole(id, role),
    'Role changed'
  );
export const useCloseUser = (id: string) =>
  useAdminChange((reason: string) => adminConsoleService.closeUser(id, reason), 'Account closed');
export const useRestoreUser = (id: string) =>
  useAdminChange<void>(() => adminConsoleService.restoreUser(id), 'Account reopened');

export const useCancelJob = (id: string) =>
  useAdminChange((reason: string) => adminConsoleService.cancelJob(id, reason), 'Job cancelled');

export const useAddTeamMember = () =>
  useAdminChange(
    (vars: { email: string; adminRole: AdminRole }) =>
      adminConsoleService.addTeamMember(vars.email, vars.adminRole),
    'Admin added'
  );
export const useChangeTeamRole = (id: string) =>
  useAdminChange(
    (adminRole: AdminRole) => adminConsoleService.changeTeamRole(id, adminRole),
    'Admin role changed'
  );
export const useRemoveTeamMember = (id: string) =>
  useAdminChange<void>(() => adminConsoleService.removeTeamMember(id), 'Admin removed');

export const useSaveCatalogueItem = (kind: CatalogueKind) =>
  useAdminChange(
    ({ id, payload }: { id?: string; payload: CataloguePayload }) =>
      id
        ? adminConsoleService.updateCatalogueItem(kind, id, payload)
        : adminConsoleService.createCatalogueItem(kind, payload),
    'Saved'
  );
