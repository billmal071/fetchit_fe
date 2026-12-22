import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { handymanService } from '@/lib/handyman';
import { handymanKeys } from '@/hooks/use-handyman';
import ProfilePage from '../profile/page';

jest.mock('next/navigation', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() } }));
jest.mock('@/lib/handyman', () => ({
  handymanService: {
    getProfile: jest.fn(),
    getDashboard: jest.fn(),
    getCategories: jest.fn(),
    updateProfile: jest.fn(),
    completeProfile: jest.fn(),
  },
}));

const service = handymanService as jest.Mocked<typeof handymanService>;
const CATEGORY = { id: '11111111-1111-4111-8111-111111111111', name: 'Plumbing', slug: 'plumbing' };
const PROFILE = {
  id: 'hp-1',
  userId: 'u-1',
  verificationStatus: 'VERIFIED',
  bio: 'Experienced plumber with years of work',
  location: 'Lagos',
  latitude: 6.5,
  longitude: 3.3,
  hourlyRate: 5000,
  yearsOfExperience: 5,
  categoryIds: [CATEGORY.id],
  updatedAt: '2026-01-01T00:00:00.000Z',
  user: { id: 'u-1', username: 'Bola' },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(<ProfilePage />, { wrapper });
  return client;
}

beforeEach(() => {
  jest.resetAllMocks();
  service.getProfile.mockResolvedValue(PROFILE as never);
  service.getDashboard.mockResolvedValue({ profile: PROFILE } as never);
  service.getCategories.mockResolvedValue([CATEGORY] as never);
});

describe('handyman profile editor', () => {
  it('reseeds the draft when the same profile comes back with a newer updatedAt', async () => {
    const user = userEvent.setup();
    const client = renderPage();
    await screen.findByRole('button', { name: /edit profile/i });

    // Same id, newer record (a save, or a refetch after a save elsewhere).
    act(() => {
      client.setQueryData(handymanKeys.profile(), {
        ...PROFILE,
        hourlyRate: 7000,
        updatedAt: '2026-01-02T00:00:00.000Z',
      });
    });

    await user.click(screen.getByRole('button', { name: /edit profile/i }));
    expect(screen.getByLabelText(/hourly rate/i)).toHaveValue(7000);
  });

  it('closes the editor after saving even while the dashboard refetch is stalled', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /edit profile/i }));

    service.getDashboard.mockImplementation(() => new Promise<never>(() => {}));
    service.getProfile.mockImplementation(() => new Promise<never>(() => {}));
    service.updateProfile.mockResolvedValue({
      id: 'hp-1',
      hourlyRate: 6000,
      updatedAt: '2026-01-02T00:00:00.000Z',
    } as never);

    const rate = screen.getByLabelText(/hourly rate/i);
    await user.clear(rate);
    await user.type(rate, '6000');
    await user.click(screen.getByRole('button', { name: /complete profile/i }));

    // Save did not wait on the dashboard: the editor closed and the view shows the saved rate.
    expect(await screen.findByRole('button', { name: /edit profile/i })).toBeEnabled();
    expect(service.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ hourlyRate: 6000 }));
    expect(service.getDashboard).toHaveBeenCalledTimes(2);
  });
});
