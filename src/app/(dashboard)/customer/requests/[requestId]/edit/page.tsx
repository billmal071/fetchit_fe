'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { RequestForm } from '@/app/components/dashboard/customer/request-form';
import { useCustomerRequest, useUpdateRequest } from '@/hooks/use-customer';
import { canEdit, requestStatusLabel } from '@/lib/customer-adapters';

export default function EditRequestPage() {
  const params = useParams<{ requestId: string }>();
  const requestId = params?.requestId ?? '';
  const router = useRouter();
  const requestQuery = useCustomerRequest(requestId);
  const updateRequest = useUpdateRequest(requestId);
  const request = requestQuery.data;
  const detailHref = `/customer/requests/${requestId}`;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SurfaceCard title="Edit request">
        <QueryState
          isLoading={requestQuery.isLoading}
          isError={requestQuery.isError}
          error={requestQuery.error}
          onRetry={() => requestQuery.refetch()}
          skeletonRows={3}
        >
          {request && !canEdit(request.status) && (
            <div className="flex flex-col items-start gap-3">
              <p className="font-ui text-sm text-body">
                This request can’t be edited because its status is “{requestStatusLabel(request.status)}”.
                Requests can only be changed while they’re waiting for handymen.
              </p>
              <Link href={detailHref} className="font-ui text-sm font-medium text-brand underline underline-offset-4">
                Back to request
              </Link>
            </div>
          )}

          {request && canEdit(request.status) && (
            <RequestForm
              initial={request}
              submitLabel="Save changes"
              isSubmitting={updateRequest.isPending}
              onCancel={() => router.push(detailHref)}
              // The API rejects `categoryId` on update (it isn't in the DTO and
              // unknown fields are refused), so it is stripped here.
              onSubmit={({ categoryId: _categoryId, ...changes }) =>
                updateRequest.mutate(changes, {
                  onSuccess: () => {
                    toast.success('Request updated');
                    router.push(detailHref);
                  },
                  onError: (error) => toast.error(error.message || 'Could not save your changes'),
                })
              }
            />
          )}
        </QueryState>
      </SurfaceCard>
    </div>
  );
}
