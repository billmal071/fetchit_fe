import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** Shared look for native selects and textareas in the dashboard forms. */
export const FIELD =
  'h-11 w-full rounded-lg border border-hairline bg-surface px-3 text-sm text-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';

export function Field({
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
        className={cn('font-ui text-strong', compact ? 'text-subtle text-xs' : 'text-sm')}
      >
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="font-ui text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
