'use client';

import { useRef, type ReactNode } from 'react';
import { ChevronDown, Check, Upload } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/**
 * Form primitives for the shopper onboarding wizard.
 *
 * Matched to the handyman onboarding form's controls — same input heights,
 * dashed upload wells, pill toggles and section spacing — so the two flows read
 * as one product.
 */

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-strong">{title}</h2>
        {description && <p className="text-xs text-subtle">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">{children}</div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor} className="text-sm font-medium text-body">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[10px] text-subtle">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  id,
  value,
  onChange,
  hint,
  ...rest
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
} & Omit<React.ComponentProps<typeof Input>, 'id' | 'value' | 'onChange'>) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} {...rest} />
    </Field>
  );
}

export function SelectField({
  label,
  id,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-full appearance-none rounded-md border border-input bg-surface pl-4 pr-10 text-sm text-strong focus:ring-2 focus:ring-ring focus:outline-none"
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
      </div>
    </Field>
  );
}

export function TextAreaField({
  label,
  id,
  value,
  onChange,
  placeholder,
  rows = 4,
  hint,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-input bg-surface p-3 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
      />
    </Field>
  );
}

/** Multi-select pills — the same treatment as the handyman availability days. */
export function PillGroup({
  options,
  selected,
  onToggle,
  columns,
}: {
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  columns?: boolean;
}) {
  return (
    <div className={cn('flex flex-wrap gap-3', columns && 'flex-col sm:flex-row')}>
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            onClick={() => onToggle(option)}
            aria-pressed={active}
            className={cn(
              'rounded-full px-4 py-1.5 text-sm transition-colors',
              active
                ? 'bg-brand text-white'
                : 'bg-brand/25 text-brand hover:bg-brand/40'
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

/** Checkbox list, used for the grouped category and service taxonomies. */
export function CheckList({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <label
            key={option}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm transition-colors',
              active
                ? 'border-brand bg-brand/10 text-strong'
                : 'border-hairline bg-surface text-body hover:border-brand/40'
            )}
          >
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                active ? 'border-brand bg-brand text-white' : 'border-hairline bg-surface'
              )}
            >
              {active && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            <input
              type="checkbox"
              checked={active}
              onChange={() => onToggle(option)}
              className="sr-only"
            />
            {option}
          </label>
        );
      })}
    </div>
  );
}

/** Single-choice cards for experience, travel distance and schedule type. */
export function RadioCards({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const active = value === option;
        return (
          <label
            key={option}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm transition-colors',
              active
                ? 'border-brand bg-brand/10 text-strong'
                : 'border-hairline bg-surface text-body hover:border-brand/40'
            )}
          >
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                active ? 'border-brand' : 'border-hairline'
              )}
            >
              {active && <span className="h-2 w-2 rounded-full bg-brand" />}
            </span>
            <input
              type="radio"
              name={name}
              checked={active}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {option}
          </label>
        );
      })}
    </div>
  );
}

/**
 * Dashed upload well. Records the filename only — there is no upload endpoint
 * on the API, so nothing leaves the browser until one exists.
 */
export function UploadField({
  label,
  fileName,
  onFile,
  accept = '.pdf,image/*',
  hint,
}: {
  label: string;
  fileName: string;
  onFile: (file: File) => void;
  accept?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Field label={label} hint={hint}>
      <div className="relative w-full">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-10 w-full cursor-pointer appearance-none items-center justify-center rounded-md border border-dashed border-hairline bg-surface px-4 transition hover:border-brand/60 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          <span className="flex items-center space-x-2">
            <Upload className="h-4 w-4 text-body" />
            <span className="truncate text-sm font-medium text-body">
              {fileName || 'Upload'}
            </span>
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(file);
            event.target.value = '';
          }}
        />
      </div>
    </Field>
  );
}

/** Read-only summary row used across the review step. */
export function SummaryRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="text-xs text-subtle">{label}</span>
      <span className="max-w-[60%] text-right text-xs font-medium text-strong">
        {value?.trim() ? value : '—'}
      </span>
    </div>
  );
}
