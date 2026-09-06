'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Phone, ChevronDown, Home, Camera, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { handymanService, MAX_DOCUMENT_SIZE_BYTES } from '@/lib/handyman';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  DocumentType,
  VerificationStatus,
  type CompleteProfilePayload,
  type ServiceCategory,
} from '@/types/handyman';

const DRAFT_KEY = 'handyman_onboarding_draft';

const LOCATIONS = [
  { value: 'lagos', label: 'Lagos State' },
  { value: 'ogun', label: 'Ogun State' },
  { value: 'abuja', label: 'Abuja (FCT)' },
] as const;

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

interface OnboardingFormData {
  fullName: string;
  phone: string;
  location: string;
  address: string;
  nin: string;
  bio: string;
  /** Kept as a string because it is bound to a text input; parsed at submit time. */
  hourlyRate: string;
  categoryId: string;
  availability: string[];
  agreedToTerms: boolean;
}

const EMPTY_FORM: OnboardingFormData = {
  fullName: '',
  phone: '',
  location: '',
  address: '',
  nin: '',
  bio: '',
  hourlyRate: '',
  categoryId: '',
  availability: [],
  agreedToTerms: false,
};

/**
 * Merge a persisted draft over the defaults, keeping only keys we still recognise.
 * Older drafts carry fields (`serviceType`, `priceSetting`) that no longer exist.
 */
function mergeDraft(saved: unknown): OnboardingFormData {
  if (typeof saved !== 'object' || saved === null) return EMPTY_FORM;
  const draft = saved as Record<string, unknown>;
  const merged: OnboardingFormData = { ...EMPTY_FORM };

  for (const key of Object.keys(EMPTY_FORM) as Array<keyof OnboardingFormData>) {
    const value = draft[key];
    if (value === undefined || value === null) continue;
    if (key === 'availability') {
      if (Array.isArray(value)) merged.availability = value.filter((d): d is string => typeof d === 'string');
    } else if (key === 'agreedToTerms') {
      merged.agreedToTerms = Boolean(value);
    } else if (typeof value === 'string') {
      merged[key] = value;
    }
  }

  return merged;
}

function PersonalDetailsForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'handyman';

  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState<OnboardingFormData>(EMPTY_FORM);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  // Read once on mount so a handyman who already submitted is not trapped behind
  // the "upload a government ID" guard on a screen they no longer need.
  const [initialStatus, setInitialStatus] = useState<string | null>(null);
  const [categoriesAttempt, setCategoriesAttempt] = useState(0);

  // Files are deliberately NOT persisted in the draft — a File cannot survive
  // JSON.stringify. Only the preview/name is kept so the UI still looks right,
  // and the submit handler tells the user to re-pick if the File is gone.
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [idDocumentFile, setIdDocumentFile] = useState<File | null>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [idFileName, setIdFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Document types already accepted by the backend in this session, so a retry
  // after a later step failed does not upload the same file twice.
  const uploadedTypesRef = useRef<Set<DocumentType>>(new Set());
  const imageReadTokenRef = useRef(0);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setFormData(mergeDraft(parsed.formData));
        if (parsed.currentStep) setCurrentStep(parsed.currentStep);
        if (parsed.imagePreview) setImagePreview(parsed.imagePreview);
        if (parsed.idFileName) setIdFileName(parsed.idFileName);
      } catch (e) {
        console.error('Failed to parse draft', e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save to local storage on change. A profile picture can be up to 5MB, and its
  // base64 data URL is ~33% larger again, so the draft can blow the localStorage
  // quota — drop the preview and retry rather than letting the effect throw and
  // take the page down with it.
  useEffect(() => {
    if (!isLoaded) return;
    const draft = { formData, currentStep, imagePreview, idFileName };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, imagePreview: null }));
      } catch (e) {
        console.error('Could not save onboarding draft', e);
      }
    }
  }, [formData, currentStep, imagePreview, idFileName, isLoaded]);

  // Service categories drive the "Select Service" dropdown. The backend wants
  // category UUIDs in `categoryIds`, so the options must come from the API —
  // hardcoded slugs are rejected by `@IsUUID`. A failed load leaves onboarding
  // with nothing selectable, so it needs its own state and a retry rather than a
  // permanent "Loading…".
  useEffect(() => {
    let cancelled = false;
    setCategoriesError(null);
    handymanService
      .getCategories()
      .then((result) => {
        if (cancelled) return;
        setCategories(Array.isArray(result) ? result : []);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(error, 'Could not load service categories.');
        setCategoriesError(message);
        toast.error(message);
      });
    return () => {
      cancelled = true;
    };
  }, [categoriesAttempt]);

  useEffect(() => {
    let cancelled = false;
    handymanService
      .getProfile()
      .then((profile) => {
        if (!cancelled) setInitialStatus(profile?.verificationStatus ?? null);
      })
      .catch((error: unknown) => {
        console.error('Could not read verification status', error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** True once the backend already holds this handyman's documents. */
  const documentsAlreadySubmitted =
    initialStatus === VerificationStatus.DOCUMENTS_SUBMITTED ||
    initialStatus === VerificationStatus.VERIFIED;

  function handleInputChange<K extends keyof OnboardingFormData>(
    field: K,
    value: OnboardingFormData[K]
  ) {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      toast.error('Image must be less than 5MB');
      return;
    }
    setProfileImageFile(file);
    uploadedTypesRef.current.delete(DocumentType.SELFIE);
    // Two quick picks race: the first read can resolve last and show the wrong
    // preview. Only the newest read is allowed to set state.
    const token = ++imageReadTokenRef.current;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (token !== imageReadTokenRef.current) return;
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleIdDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      toast.error('Document must be less than 5MB');
      return;
    }
    setIdDocumentFile(file);
    setIdFileName(file.name);
    uploadedTypesRef.current.delete(DocumentType.GOVERNMENT_ID);
  };

  const toggleDay = (day: string) => {
    setFormData((prev) => ({
      ...prev,
      availability: prev.availability.includes(day)
        ? prev.availability.filter((d) => d !== day)
        : [...prev.availability, day],
    }));
  };

  const proceedToDashboard = useCallback(() => {
    if (type === 'shopper') {
      router.push('/personal-shopper');
    } else {
      router.push('/handymen');
    }
  }, [router, type]);

  const goToStep = (step: number) => {
    setCurrentStep(step);
    window.scrollTo(0, 0);
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep === 2 && !idDocumentFile && !documentsAlreadySubmitted) {
      toast.error('Upload a government ID before continuing.');
      return;
    }
    if (currentStep < 3) {
      goToStep(currentStep + 1);
    } else {
      void handleSubmit();
    }
  };

  /**
   * Run the backend's three-step verification flow in order:
   *   1. POST /handyman/profile/complete   (UNVERIFIED -> PROFILE_COMPLETE)
   *   2. POST /handyman/documents/upload   (at least one document)
   *   3. POST /handyman/documents/submit   (PROFILE_COMPLETE -> DOCUMENTS_SUBMITTED)
   *
   * Nothing is marked "pending" and the user is not moved to the dashboard unless
   * step 3 actually returns successfully.
   */
  const handleSubmit = async () => {
    if (!formData.agreedToTerms) {
      toast.error('You must agree to the Terms & Conditions');
      return;
    }

    if (!formData.categoryId) {
      toast.error('Select the service you offer.');
      goToStep(3);
      return;
    }

    const hourlyRate = Number(formData.hourlyRate);
    if (formData.hourlyRate.trim() === '' || !Number.isFinite(hourlyRate) || hourlyRate < 0) {
      toast.error('Enter a valid hourly rate.');
      goToStep(3);
      return;
    }

    if (!formData.bio.trim()) {
      toast.error('Add a short bio describing your work.');
      goToStep(3);
      return;
    }

    if (!idDocumentFile && !documentsAlreadySubmitted) {
      toast.error(
        idFileName
          ? 'Please re-select your government ID — uploads are not kept in the saved draft.'
          : 'Upload a government ID before submitting.'
      );
      goToStep(2);
      return;
    }

    const payload: CompleteProfilePayload = {
      bio: formData.bio.trim(),
      location:
        LOCATIONS.find((option) => option.value === formData.location)?.label ||
        formData.location,
      hourlyRate,
      categoryIds: [formData.categoryId],
    };

    setIsSubmitting(true);
    try {
      // Step 1 — only valid from UNVERIFIED. If a previous attempt already got
      // past it, PATCH the profile instead of retrying an illegal transition.
      // Without the current status we cannot know which step is legal, and
      // guessing UNVERIFIED risks an illegal transition and a confusing 400.
      // Stop and let the user retry instead.
      let status: string | null;
      try {
        status = (await handymanService.getProfile())?.verificationStatus ?? null;
      } catch (error) {
        console.error('Could not read current verification status', error);
        toast.error(
          getApiErrorMessage(error, 'Could not check your verification status. Please try again.')
        );
        return;
      }

      if (status === VerificationStatus.VERIFIED) {
        toast.success('Your account is already verified.');
        localStorage.setItem('handyman_verification_status', 'verified');
        localStorage.removeItem(DRAFT_KEY);
        proceedToDashboard();
        return;
      }

      if (status === VerificationStatus.DOCUMENTS_SUBMITTED) {
        toast.info('Your documents are already with our team for review.');
        localStorage.setItem('handyman_verification_status', 'pending');
        localStorage.removeItem(DRAFT_KEY);
        proceedToDashboard();
        return;
      }

      if (status === null || status === VerificationStatus.UNVERIFIED) {
        await handymanService.completeProfile(payload);
      } else {
        await handymanService.updateProfile(payload);
      }

      // Step 2 — the government ID is required; the profile photo is uploaded as
      // a selfie when the user picked one in this session.
      const uploadOnce = async (file: File, docType: DocumentType) => {
        if (uploadedTypesRef.current.has(docType)) return;
        await handymanService.uploadDocument(file, docType);
        uploadedTypesRef.current.add(docType);
      };

      if (idDocumentFile) {
        await uploadOnce(idDocumentFile, DocumentType.GOVERNMENT_ID);
      }
      if (profileImageFile) {
        await uploadOnce(profileImageFile, DocumentType.SELFIE);
      }

      // Step 3 — only now is the profile actually under review.
      await handymanService.submitDocuments();

      toast.success('Documents submitted successfully!');
      localStorage.setItem('handyman_verification_status', 'pending');
      localStorage.removeItem(DRAFT_KEY);

      proceedToDashboard();
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(error, 'Failed to submit documents. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    toast.info('Draft saved. Setup skipped for now.');
    proceedToDashboard();
  };

  if (!isLoaded) return null;

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Header */}
      <header className="w-full bg-surface px-8 py-4 border-b border-hairline flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 bg-brand rounded items-center justify-center">
            <span className="text-white font-bold text-xl leading-none italic">f</span>
          </div>
          <span className="text-xl font-bold tracking-tight">Fetchit</span>
        </div>
        <Button
          variant="outline"
          onClick={handleSkip}
          className="rounded-full px-6 text-brand bg-brand/10 border-brand/20 hover:bg-brand/15"
        >
          Skip
        </Button>
      </header>

      {/* Main Form Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-10 my-8">

        {/* Progress bar tabs */}
        <div className="flex gap-4 mb-10 w-full max-w-2xl">
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 1 ? 'bg-brand' : 'bg-surface-muted'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 2 ? 'bg-brand' : 'bg-surface-muted'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 3 ? 'bg-brand' : 'bg-surface-muted'}`} />
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-strong mb-2">
            Step {currentStep} - {
              currentStep === 1 ? 'Personal Details' :
              currentStep === 2 ? 'Verification & Proof' :
              'Services & Pricing'
            }
          </h1>
          <p className="text-subtle text-sm">
            {currentStep === 1 ? 'Set your profile' :
             currentStep === 2 ? 'Verify your identity' :
             'Set your service details'}
          </p>
        </div>

        <form onSubmit={handleNextStep} className="space-y-8 max-w-2xl">
          {/* STEP 1 */}
          {currentStep === 1 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-medium text-body">Full Name</Label>
                  <div className="relative">
                    <Input id="fullName" value={formData.fullName} onChange={e => handleInputChange('fullName', e.target.value)} required />
                    <User className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium text-body">Phone Number</Label>
                  <div className="relative">
                    <Input id="phone" type="tel" value={formData.phone} onChange={e => handleInputChange('phone', e.target.value)} required />
                    <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium text-body">Set Your Location</Label>
                  <div className="relative">
                    <select id="location" value={formData.location} onChange={e => handleInputChange('location', e.target.value)} required className="w-full pl-4 pr-10 bg-surface rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm h-10">
                      <option value="" disabled>Select State</option>
                      {LOCATIONS.map(option => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-medium text-body">Home Address</Label>
                  <div className="relative">
                    <Input id="address" value={formData.address} onChange={e => handleInputChange('address', e.target.value)} required />
                    <Home className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-subtle" />
                  </div>
                  <p className="text-[10px] text-destructive">This is for admin records only*</p>
                </div>
              </div>

              <div className="flex items-center mt-6">
                <div className="relative w-24 h-24 rounded-full border-2 border-dashed border-hairline flex items-center justify-center bg-surface-subtle cursor-pointer overflow-hidden group hover:border-brand/60 transition-colors" onClick={handleImageClick}>
                  {imagePreview ? (
                    <img src={imagePreview} alt="Profile Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-subtle group-hover:text-brand transition-colors">
                      <User className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute right-0 bottom-0 bg-surface rounded-full p-1 border border-hairline shadow-sm translate-x-1/4 translate-y-1/4">
                    <div className="bg-surface-muted rounded-full p-1"><Camera className="w-4 h-4 text-body" /></div>
                  </div>
                </div>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                <div className="ml-6">
                  <h3 className="text-sm font-medium text-strong mb-1">Upload profile picture</h3>
                  <p className="text-xs text-destructive">Use a clear face photo. This helps customers trust you.</p>
                </div>
              </div>
            </>
          )}

          {/* STEP 2 */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div className="space-y-2">
                <Label htmlFor="nin" className="text-sm font-medium text-body">National Identity Number (NIN)</Label>
                <Input id="nin" placeholder="e.g 0432444444" value={formData.nin} onChange={e => handleInputChange('nin', e.target.value)} required />
              </div>

              <div className="space-y-2">
                <Label htmlFor="idDocument" className="text-sm font-medium text-body">Upload Government ID</Label>
                <div className="relative w-full">
                  {/* The input stays in the accessibility tree (sr-only, not
                      `hidden`) so it is reachable by keyboard; the label drives it. */}
                  {/* The input is a descendant of the visual label so keyboard
                      focus on it lights up the control via focus-within, and it
                      stays in the accessibility tree (sr-only, not `hidden`). */}
                  <label htmlFor="idDocument" className="flex items-center justify-center w-full h-10 px-4 transition bg-surface border border-hairline border-dashed rounded-md appearance-none cursor-pointer hover:border-brand/60 focus-within:ring-2 focus-within:ring-ring">
                    <span className="flex items-center space-x-2">
                      <Upload className="w-4 h-4 text-body" />
                      <span className="font-medium text-body text-sm">
                        {idFileName ? idFileName : 'Upload'}
                      </span>
                    </span>
                    <input id="idDocument" type="file" onChange={handleIdDocumentChange} className="sr-only" accept=".pdf,image/*" />
                  </label>
                </div>
                <p className="text-[10px] text-destructive">
                  e.g NIN slip, driver&apos;s licence or international passport. PDF or image, max 5MB.
                </p>
                {idFileName && !idDocumentFile && (
                  <p className="text-[10px] text-destructive">
                    Re-select this file — uploads are not kept in your saved draft.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {currentStep === 3 && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="categoryId" className="text-sm font-medium text-body">Select Service</Label>
                  <div className="relative">
                    <select id="categoryId" value={formData.categoryId} onChange={e => handleInputChange('categoryId', e.target.value)} required disabled={categories.length === 0} className="w-full pl-4 pr-10 h-10 bg-surface rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm text-subtle disabled:opacity-60">
                      <option value="" disabled>
                        {categories.length > 0
                          ? 'Select Service type'
                          : categoriesError
                            ? 'Services unavailable'
                            : 'Loading services…'}
                      </option>
                      {categories.map(category => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
                  </div>
                  {categoriesError && categories.length === 0 && (
                    <p className="text-[10px] text-destructive">
                      {categoriesError}{' '}
                      <button
                        type="button"
                        onClick={() => setCategoriesAttempt(n => n + 1)}
                        className="underline text-brand"
                      >
                        Retry
                      </button>
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="hourlyRate" className="text-sm font-medium text-body">Hourly Rate (₦)</Label>
                  <Input
                    id="hourlyRate"
                    type="number"
                    min={0}
                    step={100}
                    inputMode="numeric"
                    placeholder="e.g 5000"
                    value={formData.hourlyRate}
                    onChange={e => handleInputChange('hourlyRate', e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio" className="text-sm font-medium text-body">About Your Work</Label>
                <textarea
                  id="bio"
                  rows={4}
                  minLength={10}
                  placeholder="Tell customers about your skills and experience"
                  value={formData.bio}
                  onChange={e => handleInputChange('bio', e.target.value)}
                  required
                  className="w-full p-4 bg-surface rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                />
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-medium text-body">Availability Time</Label>
                <div className="flex flex-wrap gap-3">
                  {DAYS_OF_WEEK.map(day => {
                    const isActive = formData.availability.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`px-4 py-1.5 rounded-full text-sm transition-colors ${isActive ? 'bg-brand text-white' : 'bg-brand/25 text-brand hover:bg-brand/40'}`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-start space-x-2 pt-6">
                <input
                  type="checkbox"
                  id="terms"
                  checked={formData.agreedToTerms}
                  onChange={e => handleInputChange('agreedToTerms', e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-hairline text-brand focus:ring-brand"
                />
                <label htmlFor="terms" className="text-xs text-body leading-tight">
                  I understand that all information provided is accurate and I agree to Fetchit&apos;s <span className="text-brand">Terms & Conditions</span>.
                </label>
              </div>
            </div>
          )}

          <div className="pt-8 flex justify-between items-center">
            {currentStep > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep(currentStep - 1)}
                className="px-8 py-5 border-hairline text-body hover:bg-surface-subtle rounded-md transition-colors"
              >
                Back
              </Button>
            ) : (
              <div />
            )}
            <Button
              type="submit"
              disabled={isSubmitting || (currentStep === 3 && !formData.agreedToTerms)}
              className="px-10 py-5 bg-brand hover:bg-brand text-white rounded-md transition-colors shadow-sm min-w-[140px]"
            >
              {isSubmitting ? 'Submitting...' : currentStep === 3 ? 'Submit' : 'Continue'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function PersonalDetailsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand"></div>
      </div>
    }>
      <PersonalDetailsForm />
    </Suspense>
  );
}
