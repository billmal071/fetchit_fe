'use client';

import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin, Users } from 'lucide-react';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import {
  formatBudget,
  formatDate,
  requestStatusLabel,
  requestStatusTone,
} from '@/lib/customer-adapters';
import type { CustomerServiceRequest } from '@/types/customer';

interface CustomerRequestCardProps {
  request: CustomerServiceRequest;
}

/** One of the customer's own handyman requests, linking to its detail page. */
export function CustomerRequestCard({ request }: CustomerRequestCardProps) {
  const applicants = request._count?.applications;
  const handymanName = request.assignedHandyman?.user?.username;

  return (
    <Link
      href={`/customer/requests/${request.id}`}
      className="block w-full rounded-xl border border-hairline bg-surface-subtle p-4 transition-colors hover:border-brand/30 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="font-heading-sans truncate text-sm font-semibold text-strong sm:text-base">
              {request.title}
            </p>
            <StateChip
              label={requestStatusLabel(request.status)}
              tone={requestStatusTone(request.status)}
            />
          </div>

          <div className="font-ui mt-2 flex flex-wrap wrap-anywhere items-center gap-x-4 gap-y-1 text-[11px] text-body">
            {request.category?.name && <span>{request.category.name}</span>}
            {request.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                {request.location}
              </span>
            )}
            {request.createdAt && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3 shrink-0" aria-hidden />
                {formatDate(request.createdAt)}
              </span>
            )}
            {request.status === 'OPEN' && typeof applicants === 'number' && (
              <span className="inline-flex items-center gap-1 font-medium text-brand">
                <Users className="h-3 w-3 shrink-0" aria-hidden />
                {applicants} {applicants === 1 ? 'applicant' : 'applicants'}
              </span>
            )}
            {handymanName && request.status !== 'OPEN' && (
              <span>Handyman: {handymanName}</span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-6 lg:justify-end">
          <div className="min-w-0">
            <p className="font-ui text-[11px] font-medium text-subtle">Budget</p>
            <p className="font-heading-sans text-sm font-semibold text-strong">
              {formatBudget(request.budgetMin, request.budgetMax)}
            </p>
          </div>
          <span className="font-ui inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand">
            View
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
