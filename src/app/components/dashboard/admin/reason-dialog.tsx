'use client';

import { useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { reasonSchema } from '@/lib/validations/admin';

interface ReasonDialogProps {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  placeholder?: string;
  /** Longest reason the API accepts; the textarea stops there. */
  maxLength?: number;
  /** Resolves when the request succeeds; the dialog closes then, and stays open on failure. */
  onConfirm: (reason: string) => Promise<unknown>;
}

/**
 * Rejection step that requires a written reason — the API passes it to the
 * handyman so they know what to fix before resubmitting.
 */
export function ReasonDialog({
  trigger,
  title,
  description,
  confirmLabel,
  placeholder = 'Explain what needs to change…',
  maxLength,
  onConfirm,
}: ReasonDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: valid } = reasonSchema(maxLength).safeParse(reason);

  const handleConfirm = async () => {
    if (!valid) return;
    setIsSubmitting(true);
    try {
      await onConfirm(valid);
      setOpen(false);
      setReason('');
    } catch {
      // The caller reports the error; keep the dialog open so the text isn't lost.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={placeholder}
          rows={4}
          maxLength={maxLength}
          aria-label="Reason"
          className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[100px] w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={!valid || isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
