'use client';

import { useRef, useState } from 'react';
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
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { formatDate } from '@/app/components/dashboard/admin/pending-handyman-row';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useAdminFeatureFlags, useUpdateFeatureFlag } from '@/hooks/use-feature-flags';
import { UserRole } from '@/types/auth';
import type { AdminFeatureFlag, UpdateFeatureFlagRequest } from '@/types/feature-flags';

const FLAG_LABELS: Record<string, string> = {
  shopper_marketplace: 'Shopper marketplace',
  shopper_orders: 'Shopper orders',
  handyman_application_flows: 'Handyman applications',
};

/** "some_new_flag" -> "Some new flag" for a flag this screen has not been taught yet. */
function flagLabel(key: string): string {
  if (FLAG_LABELS[key]) return FLAG_LABELS[key];
  const text = key.replace(/_/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Display order of the role checkboxes (also the order sent to the API). */
const ROLE_OPTIONS: Array<{ role: UserRole; label: string }> = [
  { role: UserRole.CUSTOMER, label: 'Customer' },
  { role: UserRole.PERSONAL_SHOPPER, label: 'Personal shopper' },
  { role: UserRole.HANDYMAN, label: 'Handyman' },
  { role: UserRole.ADMIN, label: 'Admin' },
];

function roleLabel(role: UserRole): string {
  return ROLE_OPTIONS.find((option) => option.role === role)?.label ?? role;
}

const orderedRoles = (roles: Iterable<UserRole>): UserRole[] => {
  const set = new Set(roles);
  return ROLE_OPTIONS.map((option) => option.role).filter((role) => set.has(role));
};

const describeRoles = (roles: UserRole[]): string =>
  roles.length === 0 ? 'everyone' : orderedRoles(roles).map(roleLabel).join(', ');

function errorMessage(error: unknown, fallback: string): string {
  // ApiError.displayMessage adds the reasons the backend nests in `details`.
  if (error instanceof ApiError) return error.displayMessage || fallback;
  return error instanceof Error && error.message ? error.message : fallback;
}

function isForbidden(error: unknown): boolean {
  return (error as { statusCode?: number } | null)?.statusCode === 403;
}

/** A change waiting for the admin's confirmation. */
interface PendingChange {
  flag: AdminFeatureFlag;
  payload: UpdateFeatureFlagRequest;
  title: string;
  description: string;
  /** The control to give focus back to once the dialog closes. */
  returnTo: HTMLElement | null;
}

interface FlagCardProps {
  flag: AdminFeatureFlag;
  disabled: boolean;
  onRequestChange: (change: PendingChange) => void;
}

function FlagCard({ flag, disabled, onRequestChange }: FlagCardProps) {
  const label = flagLabel(flag.key);
  const titleId = `flag-${flag.key}-title`;
  const rolesKey = orderedRoles(flag.allowedRoles).join(',');
  const [draft, setDraft] = useState<UserRole[]>(() => orderedRoles(flag.allowedRoles));
  const [syncedKey, setSyncedKey] = useState(rolesKey);
  // Set when another admin changed the roles while this card held an unsaved selection.
  const [changedUnderneath, setChangedUnderneath] = useState(false);
  // A new version from the server (our save, or another admin's). A clean card follows it; an
  // unsaved selection is kept, and the card says the server's roles moved.
  if (syncedKey !== rolesKey) {
    const hasUnsavedSelection = draft.join(',') !== syncedKey;
    setSyncedKey(rolesKey);
    if (hasUnsavedSelection) {
      setChangedUnderneath(draft.join(',') !== rolesKey);
    } else {
      setDraft(orderedRoles(flag.allowedRoles));
      setChangedUnderneath(false);
    }
  }
  const rolesChanged = draft.join(',') !== rolesKey;
  const showChangedNotice = changedUnderneath && rolesChanged;

  const toggleRole = (role: UserRole, checked: boolean) =>
    setDraft((current) =>
      orderedRoles(checked ? [...current, role] : current.filter((r) => r !== role))
    );

  const askToggle = (target: HTMLElement) => {
    const next = !flag.enabled;
    onRequestChange({
      flag,
      payload: { enabled: next },
      title: next ? `Turn on ${label}?` : `Turn off ${label} for everyone?`,
      description: next
        ? `${label} will become available to ${describeRoles(flag.allowedRoles)}.`
        : `${label} will stop working for all users except admins.`,
      returnTo: target,
    });
  };

  const askRoles = (target: HTMLElement) =>
    onRequestChange({
      flag,
      payload: { allowedRoles: draft },
      title: `Change who can use ${label}?`,
      description:
        draft.length === 0
          ? `${label} will be open to everyone (when it is turned on).`
          : `${label} will be limited to: ${describeRoles(draft)} (when it is turned on).`,
      returnTo: target,
    });

  return (
    <SurfaceCard className="min-w-0">
      <div role="group" aria-labelledby={titleId} className="flex min-w-0 flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2
              id={titleId}
              className="font-heading text-strong text-base font-bold break-words sm:text-lg"
            >
              {label}
            </h2>
            <p className="font-ui text-body text-sm break-words">{flag.description}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span aria-hidden className="font-ui text-subtle text-xs">
              {flag.enabled ? 'On' : 'Off'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={flag.enabled}
              aria-label={label}
              disabled={disabled}
              onClick={(event) => askToggle(event.currentTarget)}
              className={cn(
                'focus-visible:ring-ring/50 relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
                flag.enabled ? 'bg-brand' : 'bg-hairline'
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'bg-surface inline-block h-5 w-5 rounded-full shadow transition-transform',
                  flag.enabled ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </button>
          </div>
        </div>

        <fieldset className="flex min-w-0 flex-col gap-2" disabled={disabled}>
          <legend className="font-ui text-strong text-sm font-medium">Allowed roles</legend>
          <p className="font-ui text-subtle text-xs">None selected means everyone.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map(({ role, label: roleText }) => (
              <label
                key={role}
                className="font-ui text-body flex min-h-9 cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="accent-brand h-4 w-4"
                  checked={draft.includes(role)}
                  onChange={(event) => toggleRole(role, event.target.checked)}
                />
                {roleText}
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={!rolesChanged || disabled}
              onClick={(event) => askRoles(event.currentTarget)}
            >
              Save roles
            </Button>
          </div>
        </fieldset>

        {showChangedNotice && (
          <p
            role="status"
            className="font-ui text-xs break-words text-amber-700 dark:text-amber-400"
          >
            Changed while you were editing: now {describeRoles(flag.allowedRoles)} (updated{' '}
            {formatDate(flag.updatedAt)} by {flag.updatedBy?.username ?? 'system'}). Your selection
            is kept; saving replaces it.
          </p>
        )}

        <p
          className="font-ui text-subtle focus-visible:ring-ring/50 scroll-mt-24 text-xs break-words outline-none focus-visible:ring-2"
          tabIndex={-1}
          data-flag-status={flag.key}
        >
          Last updated {formatDate(flag.updatedAt)} by {flag.updatedBy?.username ?? 'system'}
        </p>
      </div>
    </SurfaceCard>
  );
}

function FlagList({ flags }: { flags: AdminFeatureFlag[] }) {
  const update = useUpdateFeatureFlag();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const submitting = useRef(false);
  // The change stays here while the dialog animates out, so its copy does not blank.
  const [lastPending, setLastPending] = useState<PendingChange | null>(pending);
  if (pending && pending !== lastPending) setLastPending(pending);
  const shown = pending ?? lastPending;

  const handleRequestChange = (change: PendingChange) => {
    setServerError(null);
    setPending(change);
  };

  const handleConfirm = async () => {
    // A fast double click / double Enter must send one PATCH, not two.
    if (submitting.current || !pending) return;
    submitting.current = true;
    try {
      await update.mutateAsync({ key: pending.flag.key, payload: pending.payload });
    } catch (error) {
      // The server validates too (400/422/409): show its words, keep the draft so nothing is lost.
      const message = errorMessage(error, 'Could not update the feature flag.');
      setServerError(message);
      toast.error(message);
    } finally {
      submitting.current = false;
      setPending(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      {serverError && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Not saved</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      {flags.map((flag) => (
        <FlagCard
          key={flag.key}
          flag={flag}
          disabled={update.isPending}
          onRequestChange={handleRequestChange}
        />
      ))}

      <Dialog
        open={pending !== null}
        onOpenChange={(next) => !update.isPending && !next && setPending(null)}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            // The dialog opens from state, so Radix has no trigger to give focus back to.
            event.preventDefault();
            const target = lastPending;
            // Wait a frame so the controls are enabled again, and a saved Save-roles button
            // (now disabled, nothing left to save) falls back to the card's status line.
            requestAnimationFrame(() => {
              const control = target?.returnTo;
              if (control?.isConnected && !(control as HTMLButtonElement).disabled) {
                control.focus();
              } else if (target) {
                const status = document.querySelector<HTMLElement>(
                  `[data-flag-status="${target.flag.key}"]`
                );
                // Scroll first: with the page scrolled, the line can sit under the sticky nav.
                status?.scrollIntoView?.({ block: 'center' });
                status?.focus({ preventScroll: true });
              }
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>{shown?.title}</DialogTitle>
            <DialogDescription>{shown?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPending(null)}
              disabled={update.isPending}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirm} disabled={update.isPending}>
              {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminFeatureFlagsPage() {
  const query = useAdminFeatureFlags();

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 sm:gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-strong text-xl font-bold sm:text-2xl">Feature flags</h1>
        <p className="font-ui text-subtle text-sm">
          Switch features on or off and choose which roles can use them. Admins always see
          everything.
        </p>
      </div>

      {isForbidden(query.error) ? (
        <div className="flex min-h-[30vh] flex-col items-center justify-center gap-1 text-center">
          <p className="font-heading text-strong text-base font-bold">Admins only</p>
          <p className="font-ui text-subtle text-sm">
            Your account can’t view or change feature flags.
          </p>
        </div>
      ) : (
        <QueryState
          isLoading={query.isLoading}
          // A failed background refresh must not unmount the cards (and the unsaved role
          // selections in them): the full error screen is only for when there is nothing to show.
          isError={query.isError && !query.data}
          error={query.error}
          onRetry={() => query.refetch()}
          skeletonRows={3}
          skeletonHeight="h-[160px]"
          // Not after a failed refresh: the empty state would hide the alert and Retry below.
          isEmpty={!query.isError && query.data?.length === 0}
          emptyMessage="No feature flags yet"
        >
          {query.isError && query.data && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Could not refresh the feature flags</AlertTitle>
              <AlertDescription>
                <p>{errorMessage(query.error, 'The latest flags could not be loaded.')}</p>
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
          {query.data && <FlagList flags={query.data} />}
        </QueryState>
      )}
    </div>
  );
}
