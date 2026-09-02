'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import {
  AVAILABILITY_PREFERENCES,
  ID_TYPES,
  PAYOUT_METHODS,
  WORKING_DAYS,
  fullNameOf,
  type VerificationStatus,
} from './types';
import {
  Field,
  Grid,
  PillGroup,
  RadioCards,
  Section,
  SelectField,
  SummaryRow,
  TextField,
  UploadField,
} from './fields';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import type { StepProps } from './steps-early';

/* -------------------------------------------------------------------------- */
/* Step 6 — Availability                                                       */
/* -------------------------------------------------------------------------- */

export function StepAvailability({ draft, set, toggle }: StepProps) {
  return (
    <div className="space-y-8">
      <Section title="Availability">
        <div className="flex items-center justify-between gap-4 rounded-md border border-hairline bg-surface px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-strong">Available for Shopping</p>
            <p className="text-xs text-subtle">
              You can change this any time from your dashboard.
            </p>
          </div>
          <ToggleSwitch
            checked={draft.availableForShopping}
            onCheckedChange={(next) => set('availableForShopping', next)}
            aria-label="Available for shopping"
          />
        </div>
      </Section>

      <Section title="Working Days">
        <PillGroup
          options={WORKING_DAYS}
          selected={draft.workingDays}
          onToggle={(value) => toggle('workingDays', value)}
        />
      </Section>

      <Section title="Working Hours">
        <Grid>
          <TextField
            label="Start Time"
            id="startTime"
            type="time"
            value={draft.startTime}
            onChange={(value) => set('startTime', value)}
          />
          <TextField
            label="End Time"
            id="endTime"
            type="time"
            value={draft.endTime}
            onChange={(value) => set('endTime', value)}
          />
        </Grid>
      </Section>

      <Section title="Availability Preference">
        <RadioCards
          name="availabilityPreference"
          options={AVAILABILITY_PREFERENCES}
          value={draft.availabilityPreference}
          onChange={(value) => set('availabilityPreference', value)}
        />
      </Section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 7 — Identity Verification                                              */
/* -------------------------------------------------------------------------- */

export function StepVerification({
  draft,
  set,
  status,
  onFile,
}: StepProps & {
  status: VerificationStatus;
  onFile: (
    field: 'idDocumentName' | 'selfieName' | 'additionalDocumentNames',
    file: File
  ) => void;
}) {
  return (
    <div className="space-y-8">
      <Section
        title="Identity Information"
        description="Government-issued ID. Fetchit reviews this before approving your account."
      >
        <Grid>
          <SelectField
            label="ID Type"
            id="idType"
            value={draft.idType}
            onChange={(value) => set('idType', value)}
            options={ID_TYPES}
            placeholder="Select ID type"
          />
          <TextField
            label="ID Number"
            id="idNumber"
            value={draft.idNumber}
            onChange={(value) => set('idNumber', value)}
            placeholder="e.g. 0432444444"
          />
          <UploadField
            label="ID Document Upload"
            fileName={draft.idDocumentName}
            onFile={(file) => onFile('idDocumentName', file)}
          />
          <UploadField
            label="Selfie / Profile Verification"
            fileName={draft.selfieName}
            accept="image/*"
            onFile={(file) => onFile('selfieName', file)}
            hint="A photo of you holding your ID."
          />
        </Grid>
      </Section>

      <Section
        title="Additional Documents"
        description="Only if required — a driver’s licence, or a work certificate proving experience."
      >
        <UploadField
          label="Additional Document"
          fileName={draft.additionalDocumentNames.join(', ')}
          onFile={(file) => onFile('additionalDocumentNames', file)}
        />
      </Section>

      <Section title="Verification Status">
        <div className="flex items-center gap-3">
          <StateChip label={status} tone="bg-surface-muted text-body" />
          <p className="text-xs text-subtle">
            Set by Fetchit after review. Approval is not automatic.
          </p>
        </div>
      </Section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 8 — Payout Information                                                 */
/* -------------------------------------------------------------------------- */

export function StepPayout({
  draft,
  set,
  onVerifyBank,
  isVerifying,
}: StepProps & { onVerifyBank: () => void; isVerifying: boolean }) {
  return (
    <div className="space-y-8">
      <Section
        title="Bank Information"
        description="Where your earnings are paid. Must match your verified identity."
      >
        <Grid>
          <TextField
            label="Bank Name"
            id="bankName"
            value={draft.bankName}
            onChange={(value) => set('bankName', value)}
          />
          <TextField
            label="Account Number"
            id="accountNumber"
            inputMode="numeric"
            value={draft.accountNumber}
            onChange={(value) => set('accountNumber', value)}
            placeholder="10 digits"
          />
          <TextField
            label="Account Name"
            id="accountName"
            value={draft.accountName}
            onChange={(value) => set('accountName', value)}
            hint="Resolved automatically once the account is verified."
          />
        </Grid>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onVerifyBank}
            disabled={isVerifying}
          >
            {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Verify Bank Account
          </Button>
          {draft.bankVerified && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" />
              Verified
            </span>
          )}
        </div>
      </Section>

      <Section title="Payout Information">
        <Grid>
          <SelectField
            label="Payout Method"
            id="payoutMethod"
            value={draft.payoutMethod}
            onChange={(value) => set('payoutMethod', value)}
            options={PAYOUT_METHODS}
            placeholder="Select payout method"
          />
          <Field label="Payout Account">
            <div className="flex h-10 items-center rounded-md border border-hairline bg-surface-muted px-3 text-sm text-body">
              {draft.accountNumber
                ? `${draft.bankName || 'Bank'} · ${draft.accountNumber}`
                : 'Add your bank details above'}
            </div>
          </Field>
          <Field label="Payout Status">
            <div className="flex h-10 items-center">
              <StateChip
                label={draft.bankVerified ? 'Verified' : 'Pending verification'}
                tone={
                  draft.bankVerified
                    ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                    : 'bg-surface-muted text-body'
                }
              />
            </div>
          </Field>
        </Grid>
      </Section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 9 — Review Application                                                 */
/* -------------------------------------------------------------------------- */

export function StepReview({
  draft,
  set,
  onEdit,
  status,
}: StepProps & { onEdit: (step: number) => void; status: VerificationStatus }) {
  return (
    <div className="space-y-6">
      <ReviewBlock title="Personal Information" onEdit={() => onEdit(1)}>
        <SummaryRow label="Full Name" value={fullNameOf(draft)} />
        <SummaryRow label="Phone Number" value={draft.phone} />
        <SummaryRow label="Email" value={draft.email} />
        <SummaryRow label="Date of Birth" value={draft.dateOfBirth} />
        <SummaryRow
          label="Residential Location"
          value={[draft.area, draft.city, draft.state].filter(Boolean).join(', ')}
        />
      </ReviewBlock>

      <ReviewBlock title="Shopping Information" onEdit={() => onEdit(2)}>
        <SummaryRow label="Shopping Categories" value={draft.categories.join(', ')} />
        <SummaryRow label="Expertise" value={draft.expertise.join(', ')} />
        <SummaryRow label="Shopping Experience" value={draft.experience} />
      </ReviewBlock>

      <ReviewBlock title="Areas / Markets" onEdit={() => onEdit(2)}>
        <SummaryRow label="Markets" value={draft.locations.join(', ')} />
        <SummaryRow label="Travel Preference" value={draft.travelPreference} />
      </ReviewBlock>

      <ReviewBlock title="Extra Services" onEdit={() => onEdit(2)}>
        <SummaryRow
          label="Willing to perform extra services"
          value={draft.offersExtraServices ? 'Yes' : 'No'}
        />
      </ReviewBlock>

      <ReviewBlock title="Availability" onEdit={() => onEdit(3)}>
        <SummaryRow label="Working Days" value={draft.workingDays.join(', ')} />
        <SummaryRow
          label="Working Hours"
          value={
            draft.startTime && draft.endTime
              ? `${draft.startTime} – ${draft.endTime}`
              : undefined
          }
        />
        <SummaryRow label="Availability Preference" value={draft.availabilityPreference} />
      </ReviewBlock>

      <ReviewBlock title="Verification" onEdit={() => onEdit(4)}>
        <SummaryRow label="ID Type" value={draft.idType} />
        <SummaryRow label="ID Status" value={status} />
        <SummaryRow
          label="Selfie Verification"
          value={draft.selfieName ? 'Provided' : undefined}
        />
        <SummaryRow
          label="Additional Documents"
          value={draft.additionalDocumentNames.join(', ')}
        />
      </ReviewBlock>

      <ReviewBlock title="Payout" onEdit={() => onEdit(5)}>
        <SummaryRow label="Bank" value={draft.bankName} />
        <SummaryRow label="Account Number" value={draft.accountNumber} />
        <SummaryRow label="Account Name" value={draft.accountName} />
        <SummaryRow
          label="Verification Status"
          value={draft.bankVerified ? 'Verified' : 'Pending verification'}
        />
      </ReviewBlock>

      <Section title="Agreement">
        <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
          <input
            type="checkbox"
            checked={draft.confirmAccurate}
            onChange={(event) => set('confirmAccurate', event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]"
          />
          I confirm that the information provided is accurate.
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
          <input
            type="checkbox"
            checked={draft.agreeTerms}
            onChange={(event) => set('agreeTerms', event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]"
          />
          I agree to the Fetchit Personal Shopper Terms and Policies.
        </label>
      </Section>
    </div>
  );
}

function ReviewBlock({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-hairline bg-surface p-4">
      <header className="mb-2 flex items-center justify-between gap-4 border-b border-hairline pb-2">
        <h2 className="text-sm font-semibold text-strong">{title}</h2>
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 text-xs font-medium text-brand underline underline-offset-4"
        >
          Edit
        </button>
      </header>
      <div className="divide-y divide-hairline/60">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 10 — Application Submitted                                             */
/* -------------------------------------------------------------------------- */

const NEXT_STEPS = [
  'Information review',
  'Identity verification',
  'Shopper approval',
  'Notification when the account is approved',
];

export function StepSubmitted({ onGoToDashboard }: { onGoToDashboard: () => void }) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-hairline bg-surface p-8 text-center">
        <CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />
        <h2 className="text-lg font-bold text-strong">Application Submitted</h2>
        <p className="max-w-md text-sm text-body">
          Your Personal Shopper application has been submitted and is currently under
          review.
        </p>
        <StateChip label="Verification Pending" tone="bg-accent-yellow-soft text-accent-yellow-foreground" />
      </div>

      <Section title="Next Steps">
        <ol className="space-y-2">
          {NEXT_STEPS.map((step, index) => (
            <li
              key={step}
              className="flex items-center gap-3 rounded-md border border-hairline bg-surface px-3 py-2.5 text-sm text-body"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </Section>

      <div className="flex justify-end">
        <Button onClick={onGoToDashboard} className="bg-brand hover:bg-brand-hover">
          Go to Dashboard
        </Button>
      </div>
    </div>
  );
}
