'use client';

import Link from 'next/link';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { useShopperProfile } from '@/hooks/use-shopper';
import { useCurrentUser } from '@/hooks/use-user';
import { accountStateMessage, canAcceptWork, formatRating } from '@/lib/shopper-adapters';

const CAN_APPLY = new Set(['REGISTERED', 'ONBOARDING', 'VERIFICATION_REQUIRES_UPDATE']);

export default function ShopperProfilePage() {
  const { data: user } = useCurrentUser();
  const query = useShopperProfile();
  const profile = query.data;

  return (
    <SurfaceCard title="Profile">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
      >
        {profile && (
          <>
            <div>
              <h2 className="font-heading text-strong text-lg font-bold">
                {profile.displayName || user?.username || 'Shopper'}
              </h2>
              <p className="font-ui text-subtle mt-1 text-sm break-words">{user?.email}</p>
              {profile.bio && (
                <p className="font-ui text-body mt-3 text-sm whitespace-pre-line">{profile.bio}</p>
              )}
            </div>

            {!canAcceptWork(profile.accountState) && (
              <div className="border-hairline bg-surface-subtle flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-ui text-body text-sm">
                  {profile.rejectionReason || accountStateMessage(profile.accountState)}
                </p>
                {CAN_APPLY.has(profile.accountState) && (
                  <Link
                    href="/shopper/onboarding"
                    className="font-ui bg-brand hover:bg-brand-hover inline-flex h-10 shrink-0 items-center justify-center rounded-full px-5 text-sm font-semibold text-white transition-colors"
                  >
                    Complete profile
                  </Link>
                )}
              </div>
            )}

            <dl className="font-ui grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <Detail label="Orders completed" value={String(profile.completedOrders ?? 0)} />
              <Detail label="Rating" value={formatRating(profile.rating)} />
              <Detail label="Phone" value={user?.phone || '—'} />
            </dl>

            <ChipList title="Markets" names={profile.locations?.map((l) => l.name)} />
            <ChipList title="What you shop for" names={profile.categories?.map((c) => c.name)} />
          </>
        )}
      </QueryState>
    </SurfaceCard>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-hairline bg-surface-subtle min-w-0 rounded-xl border px-4 py-3">
      <dt className="text-subtle text-[11px] font-medium">{label}</dt>
      <dd className="text-strong mt-1 font-medium break-words">{value}</dd>
    </div>
  );
}

function ChipList({ title, names = [] }: { title: string; names?: string[] }) {
  return (
    <section>
      <h3 className="font-ui text-strong text-sm font-medium">{title}</h3>
      {names.length === 0 ? (
        <p className="font-ui text-subtle mt-2 text-sm">None chosen yet.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {names.map((name) => (
            <li
              key={name}
              className="border-hairline bg-surface-subtle text-body font-ui rounded-full border px-3 py-1 text-xs"
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
