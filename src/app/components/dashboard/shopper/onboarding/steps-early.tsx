'use client';

import Image from 'next/image';
import { Camera } from 'lucide-react';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import {
  EXAMPLE_LOCATIONS,
  EXPERIENCE_OPTIONS,
  GENDER_OPTIONS,
  SHOPPING_CATEGORIES,
  TRAVEL_OPTIONS,
  type ShopperOnboardingDraft,
} from './types';
import {
  CheckList,
  Field,
  Grid,
  PillGroup,
  RadioCards,
  Section,
  SelectField,
  TextAreaField,
  TextField,
} from './fields';

export interface StepProps {
  draft: ShopperOnboardingDraft;
  set: <K extends keyof ShopperOnboardingDraft>(
    key: K,
    value: ShopperOnboardingDraft[K]
  ) => void;
  toggle: (
    key: 'categories' | 'expertise' | 'locations' | 'workingDays',
    value: string
  ) => void;
}

/* -------------------------------------------------------------------------- */
/* Step 1 — Personal Details                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Account setup and personal profile, merged.
 *
 * They previously duplicated each other — first/last name alongside a separate
 * "Full Name", and phone number twice — so they are one step with one set of
 * fields.
 */
export function StepPersonal({
  draft,
  set,
  hasSession,
  photoPreview,
  onPhotoPick,
}: StepProps & {
  hasSession: boolean;
  photoPreview: string | null;
  onPhotoPick: () => void;
}) {
  return (
    <div className="space-y-8">
      <Section
        title="Personal Shopper Application"
        description={
          hasSession
            ? 'You’re already signed in, so we only need to confirm your details.'
            : 'Create the account you’ll use to shop for customers.'
        }
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onPhotoPick}
            aria-label="Upload profile photo"
            className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-hairline bg-surface-muted transition-colors hover:border-brand/60"
          >
            {photoPreview ? (
              <Image
                src={photoPreview}
                alt=""
                width={80}
                height={80}
                unoptimized
                className="h-full w-full object-cover"
              />
            ) : (
              <Camera className="h-6 w-6 text-subtle" />
            )}
          </button>
          <div>
            <p className="text-sm font-medium text-strong">Profile Photo</p>
            <p className="text-xs text-subtle">
              A clear face photo. Customers see this before accepting your offer.
            </p>
          </div>
        </div>

        <Grid>
          <TextField
            label="First Name"
            id="firstName"
            value={draft.firstName}
            onChange={(value) => set('firstName', value)}
          />
          <TextField
            label="Last Name"
            id="lastName"
            value={draft.lastName}
            onChange={(value) => set('lastName', value)}
          />
          <TextField
            label="Email Address"
            id="email"
            type="email"
            value={draft.email}
            onChange={(value) => set('email', value)}
            disabled={hasSession}
            hint={hasSession ? 'Tied to your existing account.' : undefined}
          />
          <TextField
            label="Phone Number"
            id="phone"
            type="tel"
            value={draft.phone}
            onChange={(value) => set('phone', value)}
            placeholder="+2348012345678"
          />
        </Grid>

        {/* Passwords are only collected when there is no session to build on. */}
        {!hasSession && (
          <Grid>
            <TextField
              label="Password"
              id="password"
              type="password"
              value={draft.password}
              onChange={(value) => set('password', value)}
            />
            <TextField
              label="Confirm Password"
              id="confirmPassword"
              type="password"
              value={draft.confirmPassword}
              onChange={(value) => set('confirmPassword', value)}
            />
          </Grid>
        )}
      </Section>

      <Section title="Personal Information">
        <Grid>
          <TextField
            label="Date of Birth"
            id="dateOfBirth"
            type="date"
            value={draft.dateOfBirth}
            onChange={(value) => set('dateOfBirth', value)}
          />
          <SelectField
            label="Gender"
            id="gender"
            value={draft.gender}
            onChange={(value) => set('gender', value)}
            options={GENDER_OPTIONS}
            placeholder="Select gender"
          />
          <TextField
            label="Residential Address"
            id="address"
            value={draft.address}
            onChange={(value) => set('address', value)}
          />
          <TextField
            label="State"
            id="state"
            value={draft.state}
            onChange={(value) => set('state', value)}
          />
          <TextField
            label="City"
            id="city"
            value={draft.city}
            onChange={(value) => set('city', value)}
          />
          <TextField
            label="Area"
            id="area"
            value={draft.area}
            onChange={(value) => set('area', value)}
          />
        </Grid>
      </Section>

      <Section title="About You">
        <TextAreaField
          label="Short Bio"
          id="bio"
          value={draft.bio}
          onChange={(value) => set('bio', value)}
          placeholder="What you're good at buying, which markets you know well, how you handle substitutions."
          hint="At least 10 characters."
        />

        <Field label="Shopping Experience">
          <RadioCards
            name="experience"
            options={EXPERIENCE_OPTIONS}
            value={draft.experience}
            onChange={(value) => set('experience', value)}
          />
        </Field>
      </Section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 2 — Shopping Preferences                                               */
/* -------------------------------------------------------------------------- */

/** Categories, markets and extra-service willingness, in one step. */
export function StepShopping({ draft, set, toggle }: StepProps) {
  return (
    <div className="space-y-8">
      <Section
        title="What can you shop for?"
        description="Broad categories only. Matching uses this, so pick everything that genuinely applies."
      >
        <CheckList
          options={SHOPPING_CATEGORIES}
          selected={draft.categories}
          onToggle={(value) => toggle('categories', value)}
        />

        {draft.categories.includes('Other') && (
          <TextField
            label="Describe the other requests you can shop for"
            id="otherCategory"
            value={draft.otherCategory}
            onChange={(value) => set('otherCategory', value)}
            placeholder="e.g. building materials, party supplies"
          />
        )}
      </Section>

      <Section
        title="Expertise"
        description="Which of your categories are you most experienced with?"
      >
        {draft.categories.length === 0 ? (
          <p className="text-xs text-subtle">
            Pick your categories above first — expertise is chosen from them.
          </p>
        ) : (
          <PillGroup
            // Expertise must be a subset of what they can shop for.
            options={SHOPPING_CATEGORIES.filter((category) =>
              draft.categories.includes(category)
            )}
            selected={draft.expertise}
            onToggle={(value) => toggle('expertise', value)}
          />
        )}
      </Section>

      <Section title="Where are you willing to shop?">
        <Grid>
          <TextField
            label="State"
            id="locationState"
            value={draft.locationState}
            onChange={(value) => set('locationState', value)}
          />
          <TextField
            label="City"
            id="locationCity"
            value={draft.locationCity}
            onChange={(value) => set('locationCity', value)}
          />
          <TextField
            label="Market / Shopping Area"
            id="market"
            value={draft.market}
            onChange={(value) => set('market', value)}
            placeholder="Add a market not listed below"
          />
        </Grid>

        <Field label="Shopping Locations">
          <PillGroup
            options={EXAMPLE_LOCATIONS}
            selected={draft.locations}
            onToggle={(value) => toggle('locations', value)}
          />
        </Field>
      </Section>

      <Section title="Travel Preference" description="How far are you willing to travel?">
        <RadioCards
          name="travelPreference"
          options={TRAVEL_OPTIONS}
          value={draft.travelPreference}
          onChange={(value) => set('travelPreference', value)}
        />
      </Section>

      <Section title="Extra Services">
        <div className="flex items-center justify-between gap-4 rounded-md border border-hairline bg-surface px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-strong">
              Willing to perform extra services
            </p>
            <p className="text-xs text-subtle">
              Things like chopping vegetables, cleaning fish or picking beans. The customer
              requests these and Fetchit sets the fee — you only choose whether you&apos;re
              willing to do them.
            </p>
          </div>
          <ToggleSwitch
            checked={draft.offersExtraServices}
            onCheckedChange={(next) => set('offersExtraServices', next)}
            aria-label="Willing to perform extra services"
          />
        </div>
      </Section>
    </div>
  );
}
