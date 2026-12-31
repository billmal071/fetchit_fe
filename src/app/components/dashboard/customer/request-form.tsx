'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LocateFixed } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useServiceCategories } from '@/hooks/use-handyman';
import type { CreateServiceRequestPayload, CustomerServiceRequest } from '@/types/customer';

/** Empty input → undefined; otherwise a non-negative whole naira amount. */
const optionalAmount = z
  .string()
  .trim()
  .refine((value) => value === '' || (/^\d+$/.test(value) && Number(value) >= 0), {
    message: 'Enter an amount in naira, numbers only',
  });

const requestSchema = z
  .object({
    categoryId: z.string().min(1, 'Choose the kind of work you need'),
    title: z
      .string()
      .trim()
      .min(5, 'Give your job a short title (at least 5 characters)')
      .max(255, 'Keep the title under 255 characters'),
    description: z
      .string()
      .trim()
      .min(20, 'Describe the problem in a bit more detail (at least 20 characters)'),
    location: z
      .string()
      .trim()
      .min(3, 'Enter the address or area where the work is')
      .max(255, 'Keep the address under 255 characters'),
    budgetMin: optionalAmount,
    budgetMax: optionalAmount,
  })
  .refine(
    (data) =>
      data.budgetMin === '' || data.budgetMax === '' || Number(data.budgetMax) >= Number(data.budgetMin),
    { message: 'Maximum budget must be at least the minimum', path: ['budgetMax'] }
  );

type RequestFormValues = z.infer<typeof requestSchema>;

interface RequestFormProps {
  /** When set, the form edits this request; the category can't change after posting. */
  initial?: CustomerServiceRequest;
  submitLabel: string;
  isSubmitting?: boolean;
  onSubmit: (payload: CreateServiceRequestPayload) => void;
  onCancel?: () => void;
}

const FIELD = 'h-11 w-full rounded-lg border border-hairline bg-surface px-3 text-sm text-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';

export function RequestForm({ initial, submitLabel, isSubmitting, onSubmit, onCancel }: RequestFormProps) {
  const isEdit = Boolean(initial);
  const categoriesQuery = useServiceCategories();
  const categoriesLoading = categoriesQuery.isLoading;
  const categories = (categoriesQuery.data ?? []).filter((category) => category.isActive !== false);
  // The select takes its value when it mounts, so the job's own category needs an
  // option before (or without) the list: still loading, failed, or since retired.
  const ownCategory =
    initial && !categories.some((category) => category.id === initial.categoryId)
      ? { id: initial.categoryId, name: initial.category?.name ?? 'Current category' }
      : null;
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    initial?.latitude != null && initial?.longitude != null
      ? { latitude: initial.latitude, longitude: initial.longitude }
      : null
  );
  const [locating, setLocating] = useState(false);
  // POST /service-requests rejects a job without coordinates — they drive
  // handyman matching. Edits may omit them, so older jobs stay editable.
  const needsCoords = !isEdit;
  const [coordsError, setCoordsError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RequestFormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      categoryId: initial?.categoryId ?? '',
      title: initial?.title ?? '',
      description: initial?.description ?? '',
      location: initial?.location ?? '',
      budgetMin: initial?.budgetMin != null ? String(initial.budgetMin) : '',
      budgetMax: initial?.budgetMax != null ? String(initial.budgetMax) : '',
    },
  });

  const useCurrentLocation = () => {
    if (!('geolocation' in navigator)) {
      toast.error('Your browser can’t share your location. Type the address instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setCoordsError(null);
        setLocating(false);
        toast.success('Location added', {
          description: 'Your hired handyman will see where the job is.',
        });
      },
      () => {
        setLocating(false);
        toast.error(
          needsCoords
            ? 'Couldn’t get your location. Allow location access in your browser and try again.'
            : 'Couldn’t get your location. You can still save with just the address.'
        );
      },
      { enableHighAccuracy: false, timeout: 10_000 }
    );
  };

  const submit = (values: RequestFormValues) => {
    if (needsCoords && !coords) return;
    onSubmit({
      categoryId: values.categoryId,
      title: values.title,
      description: values.description,
      location: values.location,
      ...(coords ?? {}),
      budgetMin: values.budgetMin === '' ? undefined : Number(values.budgetMin),
      budgetMax: values.budgetMax === '' ? undefined : Number(values.budgetMax),
    });
  };

  // Flag a missing pin alongside the field errors, so every problem shows at once.
  const onFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (needsCoords && !coords) {
      setCoordsError('Pin the job’s location so nearby handymen can find it.');
    }
    return handleSubmit(submit)(event);
  };

  return (
    <form onSubmit={onFormSubmit} className="flex flex-col gap-5" noValidate>
      <Field label="Type of work" htmlFor="categoryId" error={errors.categoryId?.message}>
        <select
          id="categoryId"
          disabled={isEdit || categoriesLoading}
          aria-invalid={Boolean(errors.categoryId)}
          aria-describedby={errors.categoryId ? 'categoryId-error' : undefined}
          className={cn(FIELD, isEdit && 'cursor-not-allowed opacity-70')}
          {...register('categoryId')}
        >
          <option value="">
            {categoriesLoading
              ? 'Loading services…'
              : categories.length === 0
                ? 'No services available'
                : 'Select a category'}
          </option>
          {(ownCategory ? [ownCategory, ...categories] : categories).map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {/* An empty dropdown with no explanation reads as a broken form, so
            say why it's empty and offer a retry. */}
        {categoriesQuery.isError && (
          <p role="alert" className="font-ui flex flex-wrap items-center gap-x-2 text-xs text-destructive">
            We couldn’t load the list of services
            {categoriesQuery.error?.message ? ` (${categoriesQuery.error.message})` : ''}.
            <button
              type="button"
              onClick={() => categoriesQuery.refetch()}
              className="font-medium text-brand underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              Try again
            </button>
          </p>
        )}
        {!categoriesLoading && !categoriesQuery.isError && categories.length === 0 && (
          <p className="font-ui text-xs text-subtle">
            No services are set up yet. Please contact support.
          </p>
        )}
        {isEdit && (
          <p className="font-ui text-xs text-subtle">
            The category can’t be changed after posting. Cancel and post a new job if it’s wrong.
          </p>
        )}
      </Field>

      <Field label="Job title" htmlFor="title" error={errors.title?.message}>
        <Input
          id="title"
          placeholder="e.g. Fix leaking kitchen sink"
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'title-error' : undefined}
          className="h-11"
          {...register('title')}
        />
      </Field>

      <Field label="What needs doing?" htmlFor="description" error={errors.description?.message}>
        <textarea
          id="description"
          rows={5}
          placeholder="Describe the problem, what you’ve noticed, and anything the handyman should bring."
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? 'description-error' : undefined}
          className={cn(FIELD, 'h-auto py-2.5')}
          {...register('description')}
        />
      </Field>

      <Field label="Address or area" htmlFor="location" error={errors.location?.message}>
        <Input
          id="location"
          placeholder="e.g. 12 Admiralty Way, Lekki Phase 1"
          autoComplete="street-address"
          aria-invalid={Boolean(errors.location)}
          aria-describedby={errors.location ? 'location-error' : undefined}
          className="h-11"
          {...register('location')}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="font-ui inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60"
          >
            <LocateFixed className="h-4 w-4" aria-hidden />
            {locating ? 'Getting your location…' : coords ? 'Update pinned location' : 'Pin my current location'}
          </button>
          {coords ? (
            <span className="font-ui text-xs text-subtle">
              Location pinned — this helps the handyman find you.
            </span>
          ) : needsCoords && !coordsError ? (
            <span className="font-ui text-xs text-subtle">
              Required — pin it from the job address, or as close as you can.
            </span>
          ) : null}
        </div>
        {coordsError && !coords && (
          <p role="alert" className="font-ui text-xs text-destructive">
            {coordsError}
          </p>
        )}
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-ui mb-2 text-sm font-medium text-strong">
          Budget (₦) <span className="font-normal text-subtle">— optional</span>
        </legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Minimum" htmlFor="budgetMin" error={errors.budgetMin?.message} compact>
            <Input
              id="budgetMin"
              inputMode="numeric"
              placeholder="5000"
              aria-invalid={Boolean(errors.budgetMin)}
              aria-describedby={errors.budgetMin ? 'budgetMin-error' : undefined}
              className="h-11"
              {...register('budgetMin')}
            />
          </Field>
          <Field label="Maximum" htmlFor="budgetMax" error={errors.budgetMax?.message} compact>
            <Input
              id="budgetMax"
              inputMode="numeric"
              placeholder="15000"
              aria-invalid={Boolean(errors.budgetMax)}
              aria-describedby={errors.budgetMax ? 'budgetMax-error' : undefined}
              className="h-11"
              {...register('budgetMax')}
            />
          </Field>
        </div>
        <p className="font-ui text-xs text-subtle">
          You pay the handyman directly once you agree a price. Fetchit doesn’t charge you for posting a job.
        </p>
      </fieldset>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="font-ui h-11 rounded-full border border-hairline px-6 text-sm font-semibold text-strong transition-colors hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="font-ui h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
        >
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  compact,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label
        htmlFor={htmlFor}
        className={cn('font-ui text-strong', compact ? 'text-xs text-subtle' : 'text-sm')}
      >
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="font-ui text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
