'use client';

import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Field, FIELD } from '@/app/components/dashboard/shell/form-field';
import { formatNaira } from '@/lib/shopper-adapters';
import { emptyItem, listSubtotal, toCreatePayload, UNITS } from '@/lib/shopping-adapters';
import {
  MAX_ITEMS,
  shoppingRequestSchema,
  type ShoppingRequestFormValues,
} from '@/lib/validations/shopping';
import { cn } from '@/lib/utils';
import type { ShoppingCategory, ShoppingLocation } from '@/types/shopper';
import type { CreateShoppingRequestPayload } from '@/types/shopping';

interface ShoppingRequestFormProps {
  /** Both must be loaded before mounting: a native select can't show a value it has no option for. */
  locations: ShoppingLocation[];
  categories: ShoppingCategory[];
  /** Prefills the list from an earlier request. */
  initial?: ShoppingRequestFormValues;
  isSubmitting?: boolean;
  onSubmit: (payload: CreateShoppingRequestPayload) => void;
  onCancel?: () => void;
}

/** Drops a market or category that has been retired since the list was first posted. */
function usableDefaults(
  initial: ShoppingRequestFormValues,
  locations: ShoppingLocation[],
  categories: ShoppingCategory[]
): ShoppingRequestFormValues {
  const known = (list: Array<{ id: string }>, id: string) =>
    list.some((entry) => entry.id === id) ? id : '';
  return {
    ...initial,
    locationId: known(locations, initial.locationId),
    items: initial.items.map((item) => ({
      ...item,
      categoryId: known(categories, item.categoryId),
    })),
  };
}

export function ShoppingRequestForm({
  locations,
  categories,
  initial,
  isSubmitting,
  onSubmit,
  onCancel,
}: ShoppingRequestFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ShoppingRequestFormValues>({
    resolver: zodResolver(shoppingRequestSchema),
    defaultValues: initial
      ? usableDefaults(initial, locations, categories)
      : { locationId: '', items: [emptyItem()], address: '', handoffArea: '', note: '' },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' }) ?? [];

  return (
    <form
      onSubmit={handleSubmit((values) => onSubmit(toCreatePayload(values)))}
      className="flex flex-col gap-5"
      noValidate
    >
      <Field label="Which market?" htmlFor="locationId" error={errors.locationId?.message}>
        <select
          id="locationId"
          aria-invalid={Boolean(errors.locationId)}
          aria-describedby={errors.locationId ? 'locationId-error' : undefined}
          className={FIELD}
          {...register('locationId')}
        >
          <option value="">Select a market</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </Field>

      <section aria-label="Shopping list" className="flex flex-col gap-4">
        <div>
          <h3 className="font-ui text-strong text-sm font-medium">Your list</h3>
          <p className="font-ui text-subtle mt-1 text-xs">
            Not sure of a price? Give your best guess. It helps shoppers plan.
          </p>
        </div>

        {fields.map((field, index) => {
          const itemErrors = errors.items?.[index];
          const id = (name: string) => `items-${index}-${name}`;
          const aria = (name: string, message?: string) => ({
            'aria-invalid': Boolean(message),
            'aria-describedby': message ? `${id(name)}-error` : undefined,
          });
          const allowsSimilar = items[index]?.substitutionPreference === 'SIMILAR_UP_TO';
          // Opens by itself when something inside needs fixing or was prefilled.
          const detailsOpen =
            Boolean(itemErrors?.brand || itemErrors?.size || itemErrors?.notes) ||
            Boolean(field.brand || field.size || field.notes || field.categoryId);

          return (
            <fieldset
              key={field.id}
              className="border-hairline bg-surface-subtle flex min-w-0 flex-col gap-4 rounded-xl border p-4"
            >
              <legend className="sr-only">Item {index + 1}</legend>
              <div className="flex items-center justify-between gap-3">
                <span aria-hidden className="font-ui text-subtle text-xs font-medium">
                  Item {index + 1}
                </span>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Remove item ${index + 1}`}
                    className="text-subtle hover:text-destructive focus-visible:ring-brand -m-2 rounded-full p-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </div>

              <Field label="Item" htmlFor={id('name')} error={itemErrors?.name?.message}>
                <Input
                  id={id('name')}
                  placeholder="e.g. Fresh tomatoes"
                  className="!bg-surface h-11"
                  {...aria('name', itemErrors?.name?.message)}
                  {...register(`items.${index}.name`)}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field
                  label="Quantity"
                  htmlFor={id('quantity')}
                  error={itemErrors?.quantity?.message}
                >
                  <Input
                    id={id('quantity')}
                    inputMode="numeric"
                    className="!bg-surface h-11"
                    {...aria('quantity', itemErrors?.quantity?.message)}
                    {...register(`items.${index}.quantity`)}
                  />
                </Field>
                <Field label="Unit" htmlFor={id('unit')} error={itemErrors?.unit?.message}>
                  <select
                    id={id('unit')}
                    className={FIELD}
                    {...aria('unit', itemErrors?.unit?.message)}
                    {...register(`items.${index}.unit`)}
                  >
                    {/* An earlier request may use a unit that isn't offered any more. */}
                    {!(UNITS as readonly string[]).includes(field.unit) && (
                      <option value={field.unit}>{field.unit}</option>
                    )}
                    {UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="col-span-2 sm:col-span-1">
                  <Field
                    label="Price each (₦)"
                    htmlFor={id('price')}
                    error={itemErrors?.estimatedUnitPrice?.message}
                  >
                    <Input
                      id={id('price')}
                      inputMode="numeric"
                      placeholder="e.g. 4500"
                      className="!bg-surface h-11"
                      {...aria('price', itemErrors?.estimatedUnitPrice?.message)}
                      {...register(`items.${index}.estimatedUnitPrice`)}
                    />
                  </Field>
                </div>
              </div>

              <Field label="If it’s not available" htmlFor={id('substitution')}>
                <select
                  id={id('substitution')}
                  className={FIELD}
                  {...register(`items.${index}.substitutionPreference`)}
                >
                  <option value="REFUND">Leave it out</option>
                  <option value="SIMILAR_UP_TO">Buy something similar</option>
                </select>
              </Field>

              {allowsSimilar && (
                <Field
                  label="Most you’d pay for each (₦)"
                  htmlFor={id('max')}
                  error={itemErrors?.maxSubstitutePrice?.message}
                >
                  <Input
                    id={id('max')}
                    inputMode="numeric"
                    className="!bg-surface h-11"
                    {...aria('max', itemErrors?.maxSubstitutePrice?.message)}
                    {...register(`items.${index}.maxSubstitutePrice`)}
                  />
                </Field>
              )}

              <details open={detailsOpen || undefined}>
                <summary className="font-ui text-brand focus-visible:ring-brand w-fit cursor-pointer rounded text-sm font-medium focus-visible:ring-2 focus-visible:outline-none">
                  Brand, size and other details (optional)
                </summary>
                <div className="mt-4 flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Brand" htmlFor={id('brand')} error={itemErrors?.brand?.message}>
                      <Input
                        id={id('brand')}
                        placeholder="Any"
                        className="!bg-surface h-11"
                        {...aria('brand', itemErrors?.brand?.message)}
                        {...register(`items.${index}.brand`)}
                      />
                    </Field>
                    <Field
                      label="Size or weight"
                      htmlFor={id('size')}
                      error={itemErrors?.size?.message}
                    >
                      <Input
                        id={id('size')}
                        placeholder="Any"
                        className="!bg-surface h-11"
                        {...aria('size', itemErrors?.size?.message)}
                        {...register(`items.${index}.size`)}
                      />
                    </Field>
                  </div>
                  {categories.length > 0 && (
                    <Field label="Category" htmlFor={id('category')}>
                      <select
                        id={id('category')}
                        className={FIELD}
                        {...register(`items.${index}.categoryId`)}
                      >
                        <option value="">Not sure</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <Field
                    label="Note for the shopper"
                    htmlFor={id('notes')}
                    error={itemErrors?.notes?.message}
                  >
                    <Input
                      id={id('notes')}
                      placeholder="e.g. Firm and red, not soft"
                      className="!bg-surface h-11"
                      {...aria('notes', itemErrors?.notes?.message)}
                      {...register(`items.${index}.notes`)}
                    />
                  </Field>
                </div>
              </details>
            </fieldset>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => append(emptyItem())}
            disabled={fields.length >= MAX_ITEMS}
            className="font-ui border-brand text-brand hover:bg-brand/5 focus-visible:ring-brand inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add another item
          </button>
          <p className="font-ui text-body text-sm">
            Your estimate:{' '}
            <span className="text-strong font-semibold tabular-nums">
              {formatNaira(listSubtotal(items))}
            </span>
          </p>
        </div>
      </section>

      <Field label="Delivery address" htmlFor="address" error={errors.address?.message}>
        <Input
          id="address"
          placeholder="e.g. 12 Admiralty Way, Lekki Phase 1"
          autoComplete="street-address"
          aria-invalid={Boolean(errors.address)}
          aria-describedby={errors.address ? 'address-error' : undefined}
          className="h-11"
          {...register('address')}
        />
      </Field>

      <Field label="Area" htmlFor="handoffArea" error={errors.handoffArea?.message}>
        <Input
          id="handoffArea"
          placeholder="e.g. Lekki Phase 1"
          aria-invalid={Boolean(errors.handoffArea)}
          aria-describedby={errors.handoffArea ? 'handoffArea-error' : undefined}
          className="h-11"
          {...register('handoffArea')}
        />
        <p className="font-ui text-subtle text-xs">
          Shoppers making offers see only this area, not your full address.
        </p>
      </Field>

      <Field label="Delivery note (optional)" htmlFor="note" error={errors.note?.message}>
        <textarea
          id="note"
          rows={3}
          placeholder="e.g. Call when you get to the gate"
          aria-invalid={Boolean(errors.note)}
          aria-describedby={errors.note ? 'note-error' : undefined}
          className={cn(FIELD, 'h-auto py-2.5')}
          {...register('note')}
        />
      </Field>

      <p className="font-ui text-subtle text-xs">
        Posting is free. Delivery, service charge, VAT and the shopper’s fee are added to your
        estimate, and you’ll see the full total on each offer before you choose one.
      </p>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="font-ui border-hairline text-strong hover:bg-surface-subtle focus-visible:ring-brand h-11 rounded-full border px-6 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand h-11 rounded-full px-6 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
        >
          {isSubmitting ? 'Posting…' : 'Post shopping list'}
        </button>
      </div>
    </form>
  );
}
