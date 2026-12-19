'use client';

import { useState } from 'react';
import { Field, FIELD } from '@/app/components/dashboard/customer/form-field';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { Request } from '@/types/dashboard';
import type { ApplyPayload } from '@/types/handyman';

const BUTTON =
  'font-ui h-11 rounded-full px-6 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60';

interface ApplyDialogProps {
  /** The job being applied to; the dialog is open while this is set. */
  request: Request | null;
  isPending?: boolean;
  onClose: () => void;
  onSubmit: (request: Request, data: ApplyPayload) => void;
}

/** Asks for a quote and a message, which is what the customer compares handymen on. */
export function ApplyDialog({ request, isPending, onClose, onSubmit }: ApplyDialogProps) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {request && (
          <ApplyForm
            key={request.id}
            request={request}
            isPending={isPending}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ApplyForm({
  request,
  isPending,
  onClose,
  onSubmit,
}: ApplyDialogProps & { request: Request }) {
  const [rate, setRate] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const digits = rate.replace(/[,\s]/g, '');
    if (digits && !/^[1-9]\d{0,8}$/.test(digits)) {
      setError('Enter a price in naira, such as 8000');
      return;
    }
    onSubmit(request, {
      ...(digits && { proposedRate: Number(digits) }),
      ...(message.trim() && { coverMessage: message.trim() }),
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <DialogHeader>
        <DialogTitle>Apply for this job</DialogTitle>
        <DialogDescription>
          {request.user.name} will see your price and message, then choose who to hire.
        </DialogDescription>
      </DialogHeader>

      <Field label="Your price (₦)" htmlFor="apply-rate" error={error}>
        <Input
          id="apply-rate"
          inputMode="numeric"
          placeholder="e.g. 8000"
          value={rate}
          onChange={(event) => {
            setRate(event.target.value);
            setError(undefined);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'apply-rate-error' : 'apply-rate-help'}
          className="h-11"
        />
        <p id="apply-rate-help" className="font-ui text-subtle text-xs">
          Leave this blank if you need to see the job first.
        </p>
      </Field>

      <Field label="Message (optional)" htmlFor="apply-message">
        <textarea
          id="apply-message"
          rows={4}
          maxLength={1000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="e.g. I’ve fixed many leaking sinks and can come tomorrow morning."
          className={`${FIELD} h-auto py-2.5`}
        />
      </Field>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className={`${BUTTON} border-hairline text-strong hover:bg-surface-subtle border`}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className={`${BUTTON} bg-brand hover:bg-brand-hover text-white`}
        >
          {isPending ? 'Sending…' : 'Send application'}
        </button>
      </div>
    </form>
  );
}
