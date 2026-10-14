'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { RequestForm } from '@/app/components/dashboard/customer/request-form';
import { useCreateRequest } from '@/hooks/use-customer';

export default function NewRequestPage() {
  const router = useRouter();
  const createRequest = useCreateRequest();

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SurfaceCard title="Post a job">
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
    </div>
  );
}
