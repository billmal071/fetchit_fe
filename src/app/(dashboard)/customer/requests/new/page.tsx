'use client';

import { Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { ShoppingBasket, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { NewShoppingRequest } from '@/app/components/dashboard/customer/new-shopping-request';
import { RequestForm } from '@/app/components/dashboard/customer/request-form';
import { FeatureGate, FeatureUnavailable } from '@/components/feature-gate';
import { useCreateRequest } from '@/hooks/use-customer';
import { cn } from '@/lib/utils';

const SERVICES = ['handyman', 'shopper'] as const;

function NewRequestContent() {
  const router = useRouter();
  const createRequest = useCreateRequest();
  const [service, setService] = useQueryState(
    'service',
    parseAsStringLiteral(SERVICES).withDefault('handyman')
  );
  // An earlier shopping request to copy the list from.
  const [copyFromId] = useQueryState('from', parseAsString.withDefault(''));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 sm:gap-6">
      <SurfaceCard title="What do you need?">
        <div role="radiogroup" aria-label="Type of service" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ServiceOption
            selected={service === 'handyman'}
            onSelect={() => setService(null)}
            icon={<Wrench className="h-6 w-6" aria-hidden />}
            title="Hire a handyman"
            description="Repairs, installation, cleaning and other work at your home."
          />
          <ServiceOption
            selected={service === 'shopper'}
            onSelect={() => setService('shopper')}
            icon={<ShoppingBasket className="h-6 w-6" aria-hidden />}
            title="Get a personal shopper"
            description="Someone buys your list from the market and delivers it."
          />
        </div>
      </SurfaceCard>

      {service === 'handyman' && (
        <SurfaceCard title="Hire a handyman">
          <p className="font-ui -mt-2 text-sm text-body">
            Describe the work and verified handymen can apply with a quote. You choose who to hire.
          </p>
          <RequestForm
            submitLabel="Post job"
            isSubmitting={createRequest.isPending}
            onCancel={() => router.back()}
            onSubmit={(payload) =>
              createRequest.mutate(payload, {
                onSuccess: (request) => {
                  toast.success('Job posted', {
                    description: 'We’ll show applications here as handymen respond.',
                  });
                  router.replace(`/customer/requests/${request.id}`);
                },
                onError: (error) => toast.error(error.message || 'Could not post your job'),
              })
            }
          />
        </SurfaceCard>
      )}

      {service === 'shopper' && (
        <FeatureGate flag="shopper_marketplace" fallback={<FeatureUnavailable />}>
          <NewShoppingRequest copyFromId={copyFromId} />
        </FeatureGate>
      )}
    </div>
  );
}

function ServiceOption({
  selected,
  onSelect,
  icon,
  title,
  description,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
        selected ? 'border-brand bg-brand/5' : 'border-hairline bg-surface hover:border-brand/40'
      )}
    >
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          selected ? 'bg-brand text-white' : 'bg-surface-subtle text-brand'
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="font-heading-sans text-sm font-semibold text-strong sm:text-base">{title}</span>
        <span className="font-ui mt-1 block text-xs text-body">{description}</span>
      </span>
    </button>
  );
}

export default function NewRequestPage() {
  // nuqs reads useSearchParams, so the route needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="h-8 w-48 animate-pulse rounded-md bg-surface-muted" />}>
      <NewRequestContent />
    </Suspense>
  );
}
