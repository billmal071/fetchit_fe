'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Logo } from '@/app/components/shared/logo';
import {
  useExtraServices,
  useShoppingCategories,
  useShoppingLocations,
  useSubmitOnboarding,
} from '@/hooks/use-shopper';
import { resolveOnboardingReferences } from '@/lib/shopper-onboarding';
import { useCurrentUser } from '@/hooks/use-user';
import {
  EMPTY_DRAFT,
  STEP_META,
  TOTAL_STEPS,
  fullNameOf,
  incompleteSteps,
  missingFor,
  toWeekdayEnum,
  type ShopperOnboardingDraft,
  type VerificationStatus,
} from '@/app/components/dashboard/shopper/onboarding/types';
import {
  StepPersonal,
  StepShopping,
} from '@/app/components/dashboard/shopper/onboarding/steps-early';
import {
  StepAvailability,
  StepPayout,
  StepReview,
  StepSubmitted,
  StepVerification,
} from '@/app/components/dashboard/shopper/onboarding/steps-late';
import { draftKey, omitFields, removeDraft, saveDraft } from '@/lib/onboarding-draft';
import type { AvailabilitySlot, ShopperOnboardingPayload } from '@/types/shopper';

const DRAFT_KEY_BASE = 'shopper_onboarding_draft';
// Never persisted: secrets, identity and payout numbers, and the photo data
// URL. The user re-enters them after a reload.
const SENSITIVE_FIELDS = ['password', 'confirmPassword', 'idNumber', 'accountNumber'] as const;

/**
 * Personal Shopper onboarding — seven steps in the handyman form's shell.
 *
 * Navigation is deliberately never blocked: a shopper can move through in any
 * order, skip out entirely and come back, because the whole draft autosaves.
 * Completeness is only enforced at the final submit, and surfaced as hints
 * along the way.
 *
 * Deliberately NOT `/onboarding/personal-details`, which posts to
 * `handymanService` and would create a handyman profile.
 */
export default function ShopperOnboardingPage() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const submitOnboarding = useSubmitOnboarding();
  // The form stores labels; the API takes ids, so labels are resolved against
  // the server's lookups when the application is submitted.
  const categoriesQuery = useShoppingCategories();
  const locationsQuery = useShoppingLocations();
  const servicesQuery = useExtraServices();

  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<ShopperOnboardingDraft>(EMPTY_DRAFT);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isVerifyingBank, setIsVerifyingBank] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Verification status is a backend decision; until submission it is local.
  const [status, setStatus] = useState<VerificationStatus>('Not Submitted');

  /* -------------------------------------------------------------- draft I/O */

  const userId = user?.id;
  const draftStorageKey = userId ? draftKey(DRAFT_KEY_BASE, userId) : null;

  useEffect(() => {
    if (!draftStorageKey) return;
    // Drop the legacy unscoped draft, which may contain plaintext PII.
    removeDraft(DRAFT_KEY_BASE);
    const saved = localStorage.getItem(draftStorageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.draft) setDraft({ ...EMPTY_DRAFT, ...parsed.draft });
        // Clamp: an older draft may have been saved on a step that no longer exists.
        if (parsed.step) setStep(Math.min(Math.max(1, parsed.step), TOTAL_STEPS));
      } catch {
        // A corrupt draft should not block onboarding; start clean.
      }
    }
    setIsLoaded(true);
  }, [draftStorageKey]);

  useEffect(() => {
    if (!isLoaded || !draftStorageKey) return;
    saveDraft(draftStorageKey, { draft: omitFields(draft, SENSITIVE_FIELDS), step });
  }, [draft, step, isLoaded, draftStorageKey]);

  // Seed identity from the session once, without clobbering typed edits.
  useEffect(() => {
    if (!isLoaded || !user) return;
    setDraft((prev) => ({
      ...prev,
      email: prev.email || user.email || '',
      phone: prev.phone || user.phone || '',
      firstName: prev.firstName || user.username || '',
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, user?.id]);

  /* ------------------------------------------------------------- draft edit */

  const set = <K extends keyof ShopperOnboardingDraft>(key: K, value: ShopperOnboardingDraft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const toggle = (key: 'categories' | 'expertise' | 'locations' | 'workingDays', value: string) =>
    setDraft((prev) => {
      const list = prev[key];
      const next = list.includes(value)
        ? list.filter((entry) => entry !== value)
        : [...list, value];

      // Dropping a category must also drop it from expertise.
      if (key === 'categories' && list.includes(value)) {
        return {
          ...prev,
          categories: next,
          expertise: prev.expertise.filter((entry) => entry !== value),
        };
      }
      return { ...prev, [key]: next };
    });

  const handlePhoto = (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleDocument = (
    field: 'idDocumentName' | 'selfieName' | 'additionalDocumentNames',
    file: File
  ) => {
    if (field === 'additionalDocumentNames') {
      set('additionalDocumentNames', [...draft.additionalDocumentNames, file.name]);
    } else {
      set(field, file.name);
    }
    // There is no upload endpoint yet, so only the name is retained.
    toast.info('Recorded for now', {
      description: 'File uploads go live once storage is configured.',
    });
  };

  /* ------------------------------------------------------------------ submit */

  const buildPayload = (
    references: Pick<ShopperOnboardingPayload, 'categoryIds' | 'locationIds' | 'serviceIds'>
  ): ShopperOnboardingPayload => ({
    displayName: fullNameOf(draft),
    bio: draft.bio.trim(),
    phone: draft.phone.trim() || undefined,
    // Only the lower bound of the selected band is meaningful as a number.
    yearsOfExperience:
      draft.experience === 'Less than 1 year'
        ? 0
        : draft.experience === '1–2 years'
          ? 1
          : draft.experience === '3–5 years'
            ? 3
            : draft.experience === '5+ years'
              ? 5
              : undefined,
    ...references,
    availability:
      draft.workingDays.length > 0
        ? draft.workingDays.map(
            (day) =>
              ({
                weekday: toWeekdayEnum(day),
                startTime: draft.startTime || undefined,
                endTime: draft.endTime || undefined,
              }) as AvailabilitySlot
          )
        : undefined,
  });

  /**
   * Categories, locations and services as the API wants them: ids from its own
   * lookups. Returns null when the shopper has to be told something first.
   */
  const resolveReferences = (): Pick<
    ShopperOnboardingPayload,
    'categoryIds' | 'locationIds' | 'serviceIds'
  > | null => {
    const lookupError = categoriesQuery.error ?? locationsQuery.error ?? servicesQuery.error;

    if (lookupError?.statusCode === 404) {
      // The API predates the shopper endpoints, so there is nothing to resolve
      // against. Send the labels as before: the submit below 404s too and takes
      // the "Saved locally" path.
      return {
        categoryIds: draft.categories,
        locationIds: draft.market.trim()
          ? [...draft.locations, draft.market.trim()]
          : draft.locations,
        serviceIds: draft.offersExtraServices ? ['ALL'] : undefined,
      };
    }
    if (lookupError) {
      toast.error('Could not load the category and location lists', {
        description: 'Check your connection and try again.',
      });
      void Promise.all([
        categoriesQuery.refetch(),
        locationsQuery.refetch(),
        servicesQuery.refetch(),
      ]);
      return null;
    }
    if (!categoriesQuery.data || !locationsQuery.data || !servicesQuery.data) {
      toast.info('Still loading the category and location lists — try again in a moment');
      return null;
    }

    const resolved = resolveOnboardingReferences(draft, {
      categories: categoriesQuery.data,
      locations: locationsQuery.data,
      services: servicesQuery.data,
    });

    if (resolved.categoryIds.length === 0 || resolved.locationIds.length === 0) {
      const missing = [
        resolved.categoryIds.length === 0 && 'a shopping category',
        resolved.locationIds.length === 0 && 'a market or location',
      ].filter(Boolean);
      toast.error(`Pick ${missing.join(' and ')} from the lists`, {
        description: 'Entries typed in by hand can’t be matched yet.',
      });
      setStep(2);
      window.scrollTo(0, 0);
      return null;
    }

    const { categories, locations } = resolved.unmatched;
    if (categories.length > 0 || locations.length > 0) {
      toast.warning('Some entries weren’t saved', {
        description: `Not on Fetchit’s lists yet: ${[...categories, ...locations].join(', ')}.`,
      });
    }

    return {
      categoryIds: resolved.categoryIds,
      locationIds: resolved.locationIds,
      serviceIds: resolved.serviceIds,
    };
  };

  const handleSubmit = () => {
    const outstanding = incompleteSteps(draft);
    if (outstanding.length > 0) {
      const first = outstanding[0];
      toast.error(`Step ${first} still needs ${missingFor(first, draft).join(', ')}`);
      setStep(first);
      window.scrollTo(0, 0);
      return;
    }
    if (!draft.confirmAccurate || !draft.agreeTerms) {
      toast.error('Confirm your details are accurate and agree to the terms');
      return;
    }

    const references = resolveReferences();
    if (!references) {
      return;
    }

    submitOnboarding.mutate(buildPayload(references), {
      onSuccess: () => {
        setStatus('Submitted');
        setStep(TOTAL_STEPS);
        if (draftStorageKey) removeDraft(draftStorageKey);
      },
      onError: (error) => {
        if (error.statusCode === 404) {
          // The endpoint does not exist yet. Show the confirmation step rather
          // than trapping the shopper on review, but keep the draft so the real
          // submission can be retried once the API lands.
          setStatus('Not Submitted');
          setStep(TOTAL_STEPS);
          toast.warning('Saved locally — not yet submitted', {
            description: 'POST /shopper/onboarding isn’t available on the API yet.',
          });
          return;
        }
        toast.error(error.message || 'Could not submit your application');
      },
    });
  };

  /* -------------------------------------------------------------- navigation */

  /** Continue never blocks — anything outstanding is caught at submit. */
  const goNext = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === TOTAL_STEPS - 1) {
      handleSubmit();
      return;
    }
    setStep((prev) => Math.min(prev + 1, TOTAL_STEPS));
    window.scrollTo(0, 0);
  };

  const goBack = () => {
    setStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo(0, 0);
  };

  /** Skip leaves the draft in place, so the flow can be resumed. */
  const handleSkip = () => {
    toast.info('Draft saved. You can finish this any time.');
    router.push('/shopper');
  };

  if (!isLoaded) return null;

  const meta = STEP_META[step - 1];
  const stepProps = { draft, set, toggle };
  const isSubmitted = step === TOTAL_STEPS;
  const isReview = step === TOTAL_STEPS - 1;
  const outstanding = missingFor(step, draft);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="flex w-full items-center justify-between border-b border-hairline bg-surface px-6 py-4">
        <div className="flex items-center gap-2">
          <Logo className="text-strong h-8 w-8" />
          <span className="text-lg font-bold tracking-tight">Fetchit</span>
        </div>
        {!isSubmitted && (
          <Button
            variant="outline"
            onClick={handleSkip}
            className="rounded-full border-brand/20 bg-brand/10 px-6 text-brand hover:bg-brand/15"
          >
            Skip
          </Button>
        )}
      </header>

      <main className="mx-auto my-8 w-full max-w-4xl flex-1 p-6 md:p-10">
        {/* One segment per step. Clicking jumps straight there — the draft is
            saved, so there is no reason to force a linear path. */}
        <nav aria-label="Onboarding steps" className="mb-10 flex w-full max-w-2xl gap-2">
          {Array.from({ length: TOTAL_STEPS }).map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => {
                setStep(index + 1);
                window.scrollTo(0, 0);
              }}
              aria-label={`Go to step ${index + 1}: ${STEP_META[index].title}`}
              aria-current={step === index + 1 ? 'step' : undefined}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                step >= index + 1 ? 'bg-brand' : 'bg-surface-muted hover:bg-brand/40'
              }`}
            />
          ))}
        </nav>

        <div className="mb-8">
          <h1 className="mb-2 text-2xl font-bold text-strong">
            Step {step} - {meta.title}
          </h1>
          <p className="text-sm text-subtle">{meta.subtitle}</p>

          {/* A hint, not a gate: you can still continue. */}
          {outstanding.length > 0 && (
            <p className="mt-3 rounded-md bg-accent-yellow-soft px-3 py-2 text-xs font-medium text-accent-yellow-foreground">
              Still needed before you can submit: {outstanding.join(', ')}. You can come
              back to this later.
            </p>
          )}
        </div>

        <form onSubmit={goNext} className="max-w-2xl space-y-8">
          {step === 1 && (
            <StepPersonal
              {...stepProps}
              hasSession={Boolean(user)}
              photoPreview={photoPreview}
              onPhotoPick={() => photoInputRef.current?.click()}
            />
          )}
          {step === 2 && <StepShopping {...stepProps} />}
          {step === 3 && <StepAvailability {...stepProps} />}
          {step === 4 && (
            <StepVerification {...stepProps} status={status} onFile={handleDocument} />
          )}
          {step === 5 && (
            <StepPayout
              {...stepProps}
              isVerifying={isVerifyingBank}
              onVerifyBank={() => {
                if (!/^\d{10}$/.test(draft.accountNumber.trim())) {
                  toast.error('Enter a 10-digit account number first');
                  return;
                }
                // Real resolution needs a bank-verification endpoint, which the
                // API does not expose; this only records the intent.
                setIsVerifyingBank(true);
                setTimeout(() => {
                  setIsVerifyingBank(false);
                  toast.info('Bank verification isn’t available yet', {
                    description: 'No account-resolution endpoint exists on the API.',
                  });
                }, 600);
              }}
            />
          )}
          {isReview && (
            <StepReview {...stepProps} status={status} onEdit={(target) => setStep(target)} />
          )}
          {isSubmitted && <StepSubmitted onGoToDashboard={() => router.push('/shopper')} />}

          {!isSubmitted && (
            <div className="flex items-center justify-between gap-4 border-t border-hairline pt-6">
              {step > 1 ? (
                <Button type="button" variant="ghost" onClick={goBack}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button
                type="submit"
                disabled={submitOnboarding.isPending}
                className="bg-brand px-8 hover:bg-brand-hover"
              >
                {step === 1 && !user
                  ? 'Create Account & Continue'
                  : isReview
                    ? 'Submit Application'
                    : 'Continue'}
              </Button>
            </div>
          )}
        </form>

        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handlePhoto(file);
            event.target.value = '';
          }}
        />
      </main>
    </div>
  );
}
