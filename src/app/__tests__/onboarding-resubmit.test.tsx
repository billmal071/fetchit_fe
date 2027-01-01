import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import PersonalDetailsPage from '@/app/onboarding/personal-details/page';
import { handymanService } from '@/lib/handyman';

jest.mock('@/hooks/use-user', () => ({
  useCurrentUser: () => ({ data: { id: 'u1' }, isPending: false }),
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('sonner', () => ({
  toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() },
}));
jest.mock('@/lib/handyman', () => ({
  handymanService: {
    getCategories: jest.fn(),
    getProfile: jest.fn(),
    completeProfile: jest.fn(),
    updateProfile: jest.fn(),
    getDocuments: jest.fn(),
    uploadDocument: jest.fn(),
    submitDocuments: jest.fn(),
  },
}));

const service = jest.mocked(handymanService);
const DRAFT_KEY = 'handyman_onboarding_draft:u1';

const doc = (type: string, status: string) => ({ id: `${type}-${status}`, type, status }) as never;

async function submitWithoutNewFiles() {
  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({
      formData: {
        bio: 'Plumber with years of work',
        location: 'lagos',
        hourlyRate: '5000',
        serviceType: 'c1',
        priceSetting: 'hour',
        agreedToTerms: true,
      },
      currentStep: 3,
    })
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PersonalDetailsPage />
    </QueryClientProvider>
  );
  const submit = await screen.findByRole('button', { name: 'Submit' });
  fireEvent.submit(submit.closest('form') as HTMLFormElement);
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  window.scrollTo = jest.fn();
  service.getCategories.mockResolvedValue([{ id: 'c1', name: 'Plumbing' }] as never);
  service.getProfile.mockResolvedValue({ verificationStatus: 'REJECTED' } as never);
  service.updateProfile.mockResolvedValue({} as never);
  service.submitDocuments.mockResolvedValue({} as never);
});

it('resubmits the documents already on file when they cover the required types', async () => {
  service.getDocuments.mockResolvedValue([
    doc('SELFIE', 'APPROVED'),
    doc('GOVERNMENT_ID', 'REJECTED'),
    doc('GOVERNMENT_ID', 'PENDING'),
  ]);
  await submitWithoutNewFiles();

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Submitted for verification'));
  expect(service.submitDocuments).toHaveBeenCalledTimes(1);
});

it.each([
  ['the government ID was rejected', [doc('SELFIE', 'APPROVED'), doc('GOVERNMENT_ID', 'REJECTED')], /government ID \(step 2\)/, /step 2/i],
  ['the selfie is missing', [doc('GOVERNMENT_ID', 'PENDING')], /profile picture \(step 1\)/, /step 1/i],
  ['nothing is on file', [], /profile picture \(step 1\) and government ID \(step 2\)/, /step 1/i],
])('asks for the file, without claiming success, when %s', async (_, documents, message, step) => {
  service.getDocuments.mockResolvedValue(documents);
  await submitWithoutNewFiles();

  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('Not submitted for verification yet', {
      description: expect.stringMatching(message),
    })
  );
  expect(service.submitDocuments).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(step);
  // The draft survives, so the user can finish from where they are.
  expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
});

it('saves a verified profile without resubmitting anything', async () => {
  service.getProfile.mockResolvedValue({ verificationStatus: 'VERIFIED' } as never);
  await submitWithoutNewFiles();

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Profile saved'));
  expect(service.submitDocuments).not.toHaveBeenCalled();
});

it('labels the second-step upload as the government ID it is sent as', async () => {
  await submitWithoutNewFiles();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));

  expect(screen.getByText('Upload Government ID')).not.toBeNull();
});
