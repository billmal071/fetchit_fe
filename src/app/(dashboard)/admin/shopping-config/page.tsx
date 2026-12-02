'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { formatDate } from '@/app/components/dashboard/admin/pending-handyman-row';
import { ApiError, SHOPPING_CONFIG_STALE_CODE } from '@/lib/api-client';
import { useShoppingConfig, useUpdateShoppingConfig } from '@/hooks/use-admin';
import {
  CONFIG_FIELDS,
  FIELD_META,
  describeChanges,
  describeMinutes,
  diffConfig,
  draftFromConfig,
  validateConfigDraft,
} from '@/lib/shopping-config-form';
import type {
  ShoppingConfig,
  ShoppingConfigDraft,
  ShoppingConfigField,
} from '@/types/shopping-config';

interface FieldSpec {
  field: ShoppingConfigField;
  /** Static helper text under the input. */
  hint?: string;
}

const SECTIONS: Array<{ title: string; fields: FieldSpec[] }> = [
  {
    title: 'Shopper fees',
    fields: [
      { field: 'minShopperFee', hint: 'The lowest fee a shopper can ask for on an offer.' },
      { field: 'maxShopperFee', hint: 'The highest fee a shopper can ask for on an offer.' },
      { field: 'deliveryFee', hint: 'Flat delivery fee added to each order.' },
    ],
  },
  {
    title: 'Percentages',
    fields: [
      { field: 'serviceChargePercent', hint: 'Platform service charge, e.g. 7.5 means 7.5%.' },
      { field: 'vatPercent', hint: 'VAT applied to orders, e.g. 7.5 means 7.5%.' },
      { field: 'priceBufferPercent', hint: 'Extra headroom held on estimated item prices.' },
    ],
  },
  {
    title: 'Timing',
    fields: [
      {
        field: 'offerWindowMinutes',
        hint: 'How long shoppers can bid on a new or reopened request.',
      },
      {
        field: 'shopperAcceptWindowMinutes',
        hint: 'How long a shopper has to accept an assigned order. Changing it also affects orders that are still waiting to be accepted.',
      },
      {
        field: 'offerAcceptanceWindowMinutes',
        hint: 'How long the customer can accept an offer after bidding closes.',
      },
    ],
  },
];

function errorMessage(error: unknown, fallback: string): string {
  // ApiError.displayMessage adds the reasons the backend nests in `details`.
  if (error instanceof ApiError) return error.displayMessage || fallback;
  return error instanceof Error && error.message ? error.message : fallback;
}

function isForbidden(error: unknown): boolean {
  return (error as { statusCode?: number } | null)?.statusCode === 403;
}

/** The typed minutes as a hint ("1,440 min = 24 h"), or null while the value isn't a number. */
function minutesHint(text: string): string | null {
  const cleaned = text.replace(/\s/g, '');
  return /^(\d+|\d{1,3}(,\d{3})+)$/.test(cleaned)
    ? describeMinutes(Number(cleaned.replace(/,/g, '')))
    : null;
}

interface ConfigFieldProps {
  spec: FieldSpec;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (field: ShoppingConfigField, value: string) => void;
}

function ConfigField({ spec, value, error, disabled, onChange }: ConfigFieldProps) {
  const { field, hint } = spec;
  const { label, kind } = FIELD_META[field];
  const id = `config-${field}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const minutes = kind === 'minutes' ? minutesHint(value) : null;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="font-ui text-strong">
        {label}
      </Label>
      <div className="relative">
        {kind === 'fee' && (
          <span
            aria-hidden
            className="font-ui text-subtle pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm"
          >
            ₦
          </span>
        )}
        <Input
          id={id}
          name={field}
          type="text"
          inputMode={kind === 'percent' ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(field, event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, error ? errorId : null].filter(Boolean).join(' ')}
          className={kind === 'fee' ? 'pl-7' : kind === 'percent' ? 'pr-8' : undefined}
        />
        {kind === 'percent' && (
          <span
            aria-hidden
            className="font-ui text-subtle pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm"
          >
            %
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} className="font-ui text-destructive text-xs">
          {error}
        </p>
      )}
      <p id={hintId} className="font-ui text-subtle text-xs">
        {minutes && <span className="text-strong font-medium">{minutes}. </span>}
        {hint}
      </p>
    </div>
  );
}

function ConfigForm({ config, onReload }: { config: ShoppingConfig; onReload: () => void }) {
  const update = useUpdateShoppingConfig();
  // `base` is the version the draft was started from. `config` can move ahead of it when
  // another admin saves; an unsaved draft is kept (and flagged) rather than replaced.
  const [base, setBase] = useState<ShoppingConfig>(config);
  const [draft, setDraft] = useState<ShoppingConfigDraft>(() => draftFromConfig(config));
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Set when the server refused our token (409). The refetch that shows the newer version may
  // still be in flight, so until then `config` equals `base` and hasConflict alone would
  // re-enable Save with the rejected token. Cleared by Reset or by loading the latest.
  const [staleRejected, setStaleRejected] = useState(false);
  const saveButton = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);

  const errors = useMemo(() => validateConfigDraft(draft), [draft]);
  const changes = useMemo(() => diffConfig(base, draft), [base, draft]);
  const changeLines = useMemo(() => describeChanges(base, changes), [base, changes]);
  const hasErrors = Object.keys(errors).length > 0;
  const hasChanges = changeLines.length > 0;
  // Reset must work even when the only edit is one that cannot be parsed (diffConfig drops it).
  const isDirty = useMemo(() => {
    const loaded = draftFromConfig(base);
    return CONFIG_FIELDS.some((field) => draft[field] !== loaded[field]);
  }, [base, draft]);
  // Strictly newer, so a render between our own save resolving and the cache catching up
  // (config still the old version) is not mistaken for someone else's change.
  const hasNewerVersion = new Date(config.updatedAt).getTime() > new Date(base.updatedAt).getTime();
  const hasConflict = (hasNewerVersion && isDirty) || staleRejected;
  if (hasNewerVersion && !isDirty) {
    // Nothing unsaved to lose: follow the new version.
    setBase(config);
    setDraft(draftFromConfig(config));
    setStaleRejected(false);
  }
  const canSave = hasChanges && !hasErrors && !hasConflict && !update.isPending;

  const handleChange = (field: ShoppingConfigField, value: string) => {
    setServerError(null);
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const handleReset = () => {
    setServerError(null);
    // staleRejected is NOT cleared here: Reset only restores the draft, `base` is still the
    // version the server refused. It clears when the newer version is adopted (below).
    setDraft(draftFromConfig(base));
  };

  const handleLoadLatest = () => {
    setServerError(null);
    if (!hasNewerVersion) {
      // The newer version has not arrived (or its fetch failed): ask for it again. The notice
      // stays, and Save stays blocked, until it lands.
      onReload();
      return;
    }
    setStaleRejected(false);
    setBase(config);
    setDraft(draftFromConfig(config));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSave) setConfirming(true);
  };

  const handleConfirm = async () => {
    // A fast double click / double Enter must send one PATCH, not two.
    if (submitting.current) return;
    // Someone else saved while the dialog was open: don't overwrite it, let the notice explain.
    if (hasConflict) {
      setConfirming(false);
      return;
    }
    submitting.current = true;
    try {
      // The token is the version the changes were made against: if anyone saved since, the
      // server refuses (409) instead of overwriting them.
      const saved = await update.mutateAsync({ ...changes, expectedUpdatedAt: base.updatedAt });
      // Follow what the server stored, so the form shows it and is clean again.
      setBase(saved);
      setDraft(draftFromConfig(saved));
      setConfirming(false);
    } catch (error) {
      // The server validates too (400/422): show its words, keep the draft so nothing is lost.
      const message = errorMessage(error, 'Could not update the shopping configuration.');
      // A stale refusal (409) is explained by the conflict notice once the refetch (started by
      // the mutation) lands, so it gets a toast only, not a second alert.
      if (error instanceof ApiError && error.code === SHOPPING_CONFIG_STALE_CODE) {
        setStaleRejected(true);
      } else {
        setServerError(message);
      }
      toast.error(message);
      setConfirming(false);
    } finally {
      submitting.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 sm:gap-6">
      <p
        className="font-ui text-subtle focus-visible:ring-ring/50 scroll-mt-24 text-sm outline-none focus-visible:ring-2"
        tabIndex={-1}
        data-config-status
      >
        Last updated {formatDate(config.updatedAt)} by {config.updatedBy?.username ?? 'system'}
      </p>

      {hasConflict && (
        <Alert>
          <AlertCircle />
          <AlertTitle>The configuration changed while you were editing</AlertTitle>
          <AlertDescription>
            <p>
              {hasNewerVersion
                ? `Updated ${formatDate(config.updatedAt)} by ${config.updatedBy?.username ?? 'system'}. `
                : 'Someone else saved first. '}
              Your edits are kept, but you can only save once you load the latest values.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleLoadLatest}>
              Discard my edits and load the latest
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {serverError && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Not saved</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      {SECTIONS.map((section) => (
        <SurfaceCard key={section.title} title={section.title}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {section.fields.map((spec) => (
              <ConfigField
                key={spec.field}
                spec={spec}
                value={draft[spec.field]}
                error={errors[spec.field]}
                disabled={update.isPending}
                onChange={handleChange}
              />
            ))}
          </div>
        </SurfaceCard>
      ))}

      <p className="font-ui text-subtle text-xs">
        Changes apply to new requests, offers and orders; existing ones keep their snapshot (except
        the shopper accept window, see its hint).
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={handleReset}
          disabled={!isDirty || update.isPending}
        >
          Reset
        </Button>
        <Button ref={saveButton} type="submit" disabled={!canSave}>
          {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save changes
        </Button>
      </div>

      <Dialog open={confirming} onOpenChange={(next) => !update.isPending && setConfirming(next)}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            // The dialog opens from state, so Radix has no trigger to give focus back to.
            event.preventDefault();
            // Wait a frame so the form has settled after a save. Then Save if it is usable (it is
            // disabled once the draft matches the saved values), else the status line.
            requestAnimationFrame(() => {
              const save = saveButton.current;
              if (save?.isConnected && !save.disabled) {
                save.focus();
              } else {
                const status = document.querySelector<HTMLElement>('[data-config-status]');
                // Scroll first: with the page scrolled, the line can sit under the sticky nav.
                status?.scrollIntoView?.({ block: 'center' });
                status?.focus({ preventScroll: true });
              }
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>Save these changes?</DialogTitle>
            <DialogDescription>
              These apply to new requests, offers and orders from now on.
              {changes.shopperAcceptWindowMinutes !== undefined &&
                ' The shopper accept window also applies to orders that are still waiting to be accepted.'}
            </DialogDescription>
          </DialogHeader>
          <ul className="font-ui flex flex-col gap-1.5 text-sm" aria-label="Changes">
            {changeLines.map((line) => (
              <li key={line.field}>
                <span className="text-strong font-medium">{line.label}:</span> {line.from} -&gt;{' '}
                {line.to}
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirming(false)}
              disabled={update.isPending}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirm} disabled={update.isPending}>
              {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm and save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

export default function AdminShoppingConfigPage() {
  const query = useShoppingConfig();

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-strong text-xl font-bold sm:text-2xl">
          Shopping configuration
        </h1>
        <p className="font-ui text-subtle text-sm">
          Fees, percentages and time windows used by personal shopping.
        </p>
      </div>

      {isForbidden(query.error) ? (
        <div className="flex min-h-[30vh] flex-col items-center justify-center gap-1 text-center">
          <p className="font-heading text-strong text-base font-bold">Admins only</p>
          <p className="font-ui text-subtle text-sm">
            Your account can’t view or change the shopping configuration.
          </p>
        </div>
      ) : (
        <QueryState
          isLoading={query.isLoading}
          // A failed background refresh must not unmount the form (and the unsaved draft in it):
          // the full error screen is only for when there is nothing to show.
          isError={query.isError && !query.data}
          error={query.error}
          onRetry={() => query.refetch()}
          skeletonRows={3}
          skeletonHeight="h-[160px]"
        >
          {query.isError && query.data && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Could not refresh the configuration</AlertTitle>
              <AlertDescription>
                <p>{errorMessage(query.error, 'The latest values could not be loaded.')}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {/* The form follows new versions itself and keeps unsaved edits (see ConfigForm). */}
          {query.data && <ConfigForm config={query.data} onReload={() => void query.refetch()} />}
        </QueryState>
      )}
    </div>
  );
}
