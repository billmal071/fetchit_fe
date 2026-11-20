import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { StatusPill } from './status-pill';
import { formatDate } from './pending-handyman-row';
import type { AdminShopperApplication } from '@/types/admin';

const AVATAR_FALLBACK = '/images/settings/avatar-default.png';

/** One shopper application in the review queue; the whole row opens its review page. */
export function ShopperApplicationRow({ application }: { application: AdminShopperApplication }) {
  const avatar = application.avatarUrl;
  const name = application.displayName || application.user?.username || 'Unnamed shopper';
  return (
    <Link
      href={`/admin/shoppers/${application.id}`}
      className="border-hairline hover:border-brand focus-visible:ring-brand flex items-center gap-3 rounded-xl border p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none sm:gap-4 sm:p-4"
    >
      <Image
        src={avatar || AVATAR_FALLBACK}
        alt=""
        width={44}
        height={44}
        unoptimized={Boolean(avatar)}
        className="bg-surface-muted h-11 w-11 shrink-0 rounded-full object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-heading-sans text-strong truncate text-sm font-bold sm:text-base">
          {name}
        </p>
        <p className="font-ui text-subtle truncate text-xs">
          {application.user?.email || 'No contact details'}
        </p>
      </div>
      <div className="hidden flex-col items-end gap-1 sm:flex">
        <StatusPill status={application.accountState} />
        <span className="font-ui text-subtle text-xs">
          Submitted {formatDate(application.submittedAt ?? application.createdAt)}
        </span>
      </div>
      <ChevronRight className="text-subtle h-5 w-5 shrink-0" aria-hidden />
    </Link>
  );
}
