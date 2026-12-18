'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { CatalogueDialog } from '@/app/components/dashboard/admin/catalogue-dialog';
import { FilterPills } from '@/app/components/dashboard/admin/list-controls';
import { useCatalogue, useSaveCatalogueItem } from '@/hooks/use-admin-console';
import { CATALOGUE_KINDS, plural } from '@/lib/admin-console';
import { formatNaira } from '@/lib/customer-adapters';
import type { CatalogueItem } from '@/types/admin-console';

type Kind = (typeof CATALOGUE_KINDS)[number];

function ItemRow({ kind, item }: { kind: Kind; item: CatalogueItem }) {
  const save = useSaveCatalogueItem(kind.value);
  const about = [
    [item.city, item.state].filter(Boolean).join(', '),
    item.description,
    item.fee != null ? formatNaira(item.fee) : null,
  ].filter(Boolean);
  const usage = [
    plural(item.providers, kind.providers),
    kind.uses && item.uses !== null ? plural(item.uses, kind.uses) : null,
  ].filter(Boolean);
  const toggle = () => save.mutate({ id: item.id, payload: { isActive: !item.isActive } });

  return (
    <li className="border-hairline flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-heading-sans text-strong flex flex-wrap items-center gap-2 text-sm font-bold sm:text-base">
          <span className="break-words">{item.name}</span>
          {!item.isActive && <StateChip label="Off" tone="bg-surface-muted text-body" />}
        </p>
        {about.length > 0 && (
          <p className="font-ui text-body text-sm break-words">{about.join(' · ')}</p>
        )}
        <p className="font-ui text-subtle text-xs">{usage.join(' · ')}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <CatalogueDialog
          kind={kind}
          item={item}
          trigger={
            <Button variant="outline" size="sm" aria-label={`Edit ${item.name}`}>
              Edit
            </Button>
          }
        />
        {item.isActive ? (
          <ConfirmAction
            trigger={
              <Button
                variant="outline"
                size="sm"
                disabled={save.isPending}
                aria-label={`Switch off ${item.name}`}
              >
                Switch off
              </Button>
            }
            title={`Switch off ${item.name}?`}
            description="People can no longer pick it. Jobs and orders that already use it stay as they are, and you can switch it back on."
            confirmLabel="Switch off"
            isPending={save.isPending}
            onConfirm={toggle}
          />
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={save.isPending}
            onClick={toggle}
            aria-label={`Switch on ${item.name}`}
          >
            Switch on
          </Button>
        )}
      </div>
    </li>
  );
}

export default function AdminCataloguePage() {
  const [kindId, setKindId] = useQueryState(
    'kind',
    parseAsString.withDefault(CATALOGUE_KINDS[0].value)
  );
  const kind = CATALOGUE_KINDS.find(({ value }) => value === kindId) ?? CATALOGUE_KINDS[0];
  const query = useCatalogue(kind.value);
  const items = query.data ?? [];

  return (
    <SurfaceCard
      title="Catalogue"
      action={
        <CatalogueDialog
          key={kind.value}
          kind={kind}
          trigger={
            <button
              type="button"
              className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add {kind.one}
            </button>
          }
        />
      }
    >
      <FilterPills
        label="Which list"
        options={CATALOGUE_KINDS}
        value={kind.value}
        onChange={(value) => void setKindId(value)}
      />
      <p className="font-ui text-body -mt-1 text-sm">{kind.hint}</p>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={items.length === 0}
        emptyMessage={`No ${kind.label.toLowerCase()} yet.`}
        onRetry={() => query.refetch()}
        skeletonRows={5}
        skeletonHeight="h-[84px]"
      >
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <ItemRow key={item.id} kind={kind} item={item} />
          ))}
        </ul>
      </QueryState>
    </SurfaceCard>
  );
}
