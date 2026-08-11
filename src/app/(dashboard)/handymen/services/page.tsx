'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { RequestCard } from '@/app/components/dashboard/handymen/request-card';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { mockRequests } from '@/lib/mock-data';
import { Request } from '@/types/dashboard';

/**
 * Handyman Jobs page — design node 3441:544. Requests you've sent show a
 * "Cancel Request" pill; incoming ones show Decline / Accept.
 */
export default function JobsPage() {
  const [requests, setRequests] = useState<Request[]>(mockRequests);

  const handleAccept = (id: string) => {
    const request = requests.find((r) => r.id === id);
    if (!request) return;
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'ongoing' as const } : r))
    );
    toast.success('Job request accepted!', {
      description: `You accepted ${request.user.name}'s request`,
    });
  };

  const handleDecline = (id: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== id));
    toast.info('Request declined');
  };

  const handleCancel = (id: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== id));
    toast.info('Request cancelled');
  };

  const jobs = requests.filter((r) => r.status !== 'completed');

  return (
    <div className="mx-auto w-full max-w-[981px]">
      <h1 className="font-heading text-xl leading-[1.4] font-bold text-strong sm:text-2xl">
        Job Requests
      </h1>

      {jobs.length === 0 ? (
        <div className="mt-[30px]">
          <EmptyState message="You have no job requests yet." />
        </div>
      ) : (
        <div className="mt-[30px] flex flex-col gap-[25px] pb-6">
          {jobs.map((request) =>
            request.status === 'ongoing' ? (
              <RequestCard
                key={request.id}
                request={request}
                tabType="ongoing"
                onCancel={() => handleCancel(request.id)}
              />
            ) : (
              <RequestCard
                key={request.id}
                request={request}
                tabType="new"
                onAccept={() => handleAccept(request.id)}
                onDecline={() => handleDecline(request.id)}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
