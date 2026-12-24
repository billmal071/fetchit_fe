'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ShoppingRequestForm } from '@/app/components/dashboard/customer/shopping-request-form';
import { useCreateShoppingRequest, useCustomerShoppingRequest } from '@/hooks/use-shopping';
import { useShoppingCategories, useShoppingLocations } from '@/hooks/use-shopper';
import { toFormValues } from '@/lib/shopping-adapters';

interface NewShoppingRequestProps {
  /** An earlier request to copy the list from. */
  copyFromId?: string;
}

export function NewShoppingRequest({ copyFromId = '' }: NewShoppingRequestProps) {
  const router = useRouter();
  const locationsQuery = useShoppingLocations();
  // Optional on the form, so a failure here doesn't block posting.
  const categoriesQuery = useShoppingCategories();
  const copyQuery = useCustomerShoppingRequest(copyFromId);
  const createRequest = useCreateShoppingRequest();

  const locations = locationsQuery.data ?? [];

  return (
    <SurfaceCard title="Get a personal shopper">
      <p className="font-ui text-body -mt-2 text-sm">
        List what you need. Shoppers at your market send offers, and you choose one.
      </p>
      <QueryState
        isLoading={locationsQuery.isLoading || categoriesQuery.isLoading || copyQuery.isLoading}
        isError={locationsQuery.isError}
        error={locationsQuery.error}
        isEmpty={locations.length === 0}
        emptyMessage="No markets are available yet. Please check back soon."
        onRetry={() => locationsQuery.refetch()}
      >
        {copyQuery.isError && !copyQuery.data && (
          <p role="alert" className="font-ui text-destructive text-sm">
            We couldn’t load your earlier list, so you’re starting a new one.
          </p>
        )}
        <ShoppingRequestForm
          locations={locations}
          categories={categoriesQuery.data ?? []}
          initial={copyQuery.data && toFormValues(copyQuery.data)}
          isSubmitting={createRequest.isPending}
          onCancel={() => router.back()}
          onSubmit={(payload) =>
            createRequest.mutate(payload, {
              onSuccess: (request) => {
                toast.success('Shopping list posted', {
                  description: 'Offers from shoppers will show up here.',
                });
                router.replace(`/customer/shopping-requests/${request.id}`);
              },
              onError: (error) =>
                toast.error(
                  error.displayMessage || error.message || 'Could not post your shopping list'
                ),
            })
          }
        />
      </QueryState>
    </SurfaceCard>
  );
}
