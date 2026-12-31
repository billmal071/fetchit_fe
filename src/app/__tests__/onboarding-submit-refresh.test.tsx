import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PersonalDetailsPage from '@/app/onboarding/personal-details/page';
import { handymanKeys } from '@/hooks/use-handyman';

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
    getCategories: jest.fn().mockResolvedValue([{ id: 'c1', name: 'Plumbing' }]),
    getProfile: jest.fn().mockResolvedValue({ verificationStatus: 'REJECTED' }),
    updateProfile: jest.fn().mockResolvedValue({}),
  },
}));

it('marks the cached dashboard and profile stale once resubmitted', async () => {
  localStorage.setItem(
    'handyman_onboarding_draft:u1',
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
  const client = new QueryClient();
  client.setQueryData(handymanKeys.dashboard(), { verificationStatus: 'REJECTED' });
  client.setQueryData(handymanKeys.profile(), { verificationStatus: 'REJECTED' });
  render(
    <QueryClientProvider client={client}>
      <PersonalDetailsPage />
    </QueryClientProvider>
  );

  const submit = await screen.findByRole('button', { name: 'Submit' });
  fireEvent.submit(submit.closest('form') as HTMLFormElement);

  await waitFor(() => {
    expect(client.getQueryState(handymanKeys.dashboard())?.isInvalidated).toBe(true);
    expect(client.getQueryState(handymanKeys.profile())?.isInvalidated).toBe(true);
  });
});
