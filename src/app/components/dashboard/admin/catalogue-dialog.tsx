'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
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
import { Field, FIELD } from '@/app/components/dashboard/customer/form-field';
import { useSaveCatalogueItem } from '@/hooks/use-admin-console';
import type { CATALOGUE_KINDS } from '@/lib/admin-console';
import { cn } from '@/lib/utils';
import type { CatalogueItem, CataloguePayload } from '@/types/admin-console';

type Kind = (typeof CATALOGUE_KINDS)[number];
type FieldName = 'name' | Kind['fields'][number];

const LABELS: Record<FieldName, string> = {
  name: 'Name',
  description: 'Description',
  icon: 'Icon name',
  city: 'City',
  state: 'State',
  fee: 'Fee in naira',
};
const MAX_LENGTH: Partial<Record<FieldName, number>> = { description: 1000 };
const MAX_FEE = 1_000_000;

const textOf = (item: CatalogueItem | undefined, field: FieldName): string =>
  item?.[field] == null ? '' : String(item[field]);

/**
 * The fields to send: every filled one for a new item, only the changed ones for an edit.
 * Null when nothing changed.
 */
export function cataloguePayload(
  fields: readonly FieldName[],
  values: Partial<Record<FieldName, string>>,
  item?: CatalogueItem
): CataloguePayload | null {
  const payload: CataloguePayload = {};
  for (const field of fields) {
    const value = (values[field] ?? '').trim();
    if (value === textOf(item, field)) continue;
    if (field === 'fee') payload.fee = value === '' ? null : Number(value);
    else payload[field] = value;
  }
  return Object.keys(payload).length > 0 ? payload : null;
}

export function catalogueErrors(
  values: Partial<Record<FieldName, string>>
): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  if (!/[a-z0-9]/i.test(values.name ?? '')) errors.name = 'Enter a name';
  const fee = (values.fee ?? '').trim();
  if (fee && (!/^\d+$/.test(fee) || Number(fee) > MAX_FEE)) {
    errors.fee = `Enter a whole number up to ${MAX_FEE.toLocaleString('en-NG')}`;
  }
  return errors;
}

/** Adds an item to one of the catalogue lists, or edits one. */
export function CatalogueDialog({
  kind,
  item,
  trigger,
}: {
  kind: Kind;
  item?: CatalogueItem;
  trigger: ReactNode;
}) {
  const fields: FieldName[] = ['name', ...kind.fields];
  const initial = () => Object.fromEntries(fields.map((field) => [field, textOf(item, field)]));
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Partial<Record<FieldName, string>>>(initial);
  const [submitted, setSubmitted] = useState(false);
  const save = useSaveCatalogueItem(kind.value);
  const errors = submitted ? catalogueErrors(values) : {};

  const handleOpen = (next: boolean) => {
    if (save.isPending) return;
    if (next) {
      setValues(initial());
      setSubmitted(false);
    }
    setOpen(next);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(catalogueErrors(values)).length > 0) return;
    const payload = cataloguePayload(fields, values, item);
    if (!payload) {
      setOpen(false);
      return;
    }
    try {
      await save.mutateAsync({ id: item?.id, payload });
      setOpen(false);
    } catch {
      // The hook reports the error; stay open so nothing typed is lost.
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? `Edit ${item.name}` : `Add a ${kind.one}`}</DialogTitle>
          <DialogDescription>{kind.hint}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {fields.map((field) => {
            const id = `catalogue-${field}`;
            const props = {
              id,
              value: values[field] ?? '',
              maxLength: MAX_LENGTH[field] ?? 100,
              'aria-invalid': Boolean(errors[field]),
              'aria-describedby': errors[field] ? `${id}-error` : undefined,
              onChange: (event: { target: { value: string } }) =>
                setValues((current) => ({ ...current, [field]: event.target.value })),
            };
            return (
              <Field
                key={field}
                label={field === 'name' ? LABELS.name : `${LABELS[field]} (optional)`}
                htmlFor={id}
                error={errors[field]}
              >
                {field === 'description' ? (
                  <textarea {...props} rows={3} className={cn(FIELD, 'h-auto py-2')} />
                ) : (
                  <input
                    {...props}
                    inputMode={field === 'fee' ? 'numeric' : undefined}
                    className={FIELD}
                  />
                )}
              </Field>
            );
          })}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpen(false)}
              disabled={save.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {item ? 'Save' : 'Add'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
