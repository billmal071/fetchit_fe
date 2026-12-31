import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/lib/api-client';
import HandymanDashboardPage from '../handymen/page';
import HandymanProfilePage from '../handymen/profile/page';
import ShopperDashboardPage from '../shopper/page';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('sonner', () => ({
  toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() },
}));

type Query = {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: jest.Mock;
};
const ok = (data: unknown): Query => ({
  data,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
});
const failed = (statusCode: number): Query => ({
  ...ok(undefined),
  isError: true,
  error: new ApiError('Internal server error', statusCode),
});

const mockQueries: Record<string, Query> = {};

jest.mock('@/hooks/use-user', () => ({
  useCurrentUser: () => ({ data: { username: 'Bola' } }),
}));
jest.mock('@/hooks/use-handyman', () => {
  const idle = { isPending: false, mutate: jest.fn(), mutateAsync: jest.fn() };
  return {
    useHandymanDashboard: () => mockQueries.handymanDashboard,
    useHandymanProfile: () => mockQueries.handymanProfile,
    useHandymanApplications: () => ({ data: [], isLoading: false }),
    useBrowseRequests: () => ({ data: { data: [] }, isLoading: false }),
    useServiceCategories: () => ({ data: [], isLoading: false, isError: false }),
    useApplyToRequest: () => idle,
    useUpdateProfile: () => idle,
    useCompleteProfile: () => idle,
  };
});
jest.mock('@/hooks/use-shopper', () => ({
  useShopperDashboard: () => mockQueries.shopperDashboard,
  useShopperProfile: () => mockQueries.shopperProfile,
  useSetAvailability: () => ({ isPending: false, mutate: jest.fn() }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockQueries.handymanDashboard = ok({ verificationStatus: 'VERIFIED' });
  mockQueries.handymanProfile = ok({ id: 'hp-1', verificationStatus: 'VERIFIED' });
  mockQueries.shopperDashboard = failed(404);
  mockQueries.shopperProfile = ok({ accountState: 'APPROVED', isOnline: false });
});

const handyman = (verificationStatus: string, rejectionReason?: string) => {
  mockQueries.handymanDashboard = ok({ profile: { verificationStatus, rejectionReason } });
};
const shopper = (accountState: string, extra: object = {}) => {
  mockQueries.shopperProfile = ok({ accountState, ...extra });
};

describe('handyman verification states', () => {
  it('tells a rejected handyman why and how to resubmit', async () => {
    handyman('REJECTED', 'ID photo is blurry');
    render(<HandymanDashboardPage />);

    expect(screen.getByText('Reason: ID photo is blurry')).toBeInTheDocument();
    expect(screen.getByText(/Your verification was rejected/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resubmit Verification' }));
    expect(mockPush).toHaveBeenCalledWith('/onboarding/personal-details?type=handyman');
  });

  it('does not ask a verified handyman to complete their profile', async () => {
    handyman('VERIFIED', 'an old reason');
    render(<HandymanDashboardPage />);

    expect(screen.queryByRole('button', { name: 'Complete Profile' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Reason:/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View Profile' }));
    expect(mockPush).toHaveBeenCalledWith('/handymen/profile');
  });

  it('asks for documents once the profile is complete', () => {
    handyman('PROFILE_COMPLETE');
    render(<HandymanDashboardPage />);

    expect(screen.getByRole('button', { name: 'Upload Documents' })).toBeEnabled();
  });
});

describe('shopper account states', () => {
  it('shows the reason and resubmit path when an update is required', async () => {
    shopper('VERIFICATION_REQUIRES_UPDATE', { rejectionReason: 'Add a clearer bio' });
    render(<ShopperDashboardPage />);

    expect(screen.getByText('Reason: Add a clearer bio')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Update Application' }));
    expect(mockPush).toHaveBeenCalledWith('/shopper/onboarding');
  });

  it.each([
    ['SUSPENDED', /Your account is suspended/],
    ['DEACTIVATED', /This account is deactivated/],
  ])('%s is not asked to verify or shown as online', (state, message) => {
    shopper(state, { isOnline: true });
    render(<ShopperDashboardPage />);

    expect(screen.getAllByText(message).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Complete your verification/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete Profile' })).not.toBeInTheDocument();
    expect(screen.queryByText(/accepting requests/)).not.toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });

  it('does not ask an approved shopper to complete their profile', () => {
    render(<ShopperDashboardPage />);

    expect(screen.getByText(/You’re approved/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete Profile' })).not.toBeInTheDocument();
  });
});

describe('shopper with no profile yet', () => {
  it('keeps the way into onboarding when the profile is a 404', async () => {
    mockQueries.shopperProfile = failed(404);
    render(<ShopperDashboardPage />);

    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Complete Profile' }));
    expect(mockPush).toHaveBeenCalledWith('/shopper/onboarding');
  });
});

describe('approved shopper copy', () => {
  it('does not tell a shopper who is online to go online', () => {
    shopper('APPROVED', { isOnline: true });
    render(<ShopperDashboardPage />);

    expect(screen.getByText('Online — accepting requests')).toBeInTheDocument();
    expect(screen.queryByText(/Go online/)).not.toBeInTheDocument();
  });
});

describe('load failures', () => {
  it('handyman dashboard offers a retry instead of zeros', async () => {
    mockQueries.handymanDashboard = failed(500);
    render(<HandymanDashboardPage />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Active Jobs')).not.toBeInTheDocument();
    expect(screen.queryByText(/Complete your verification/)).not.toBeInTheDocument();
    expect(screen.queryByText('Internal server error')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockQueries.handymanDashboard.refetch).toHaveBeenCalled();
  });

  it('handyman dashboard keeps the way into onboarding when it is a 404', async () => {
    mockQueries.handymanDashboard = failed(404);
    render(<HandymanDashboardPage />);

    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Complete Profile' }));
    expect(mockPush).toHaveBeenCalledWith('/onboarding/personal-details?type=handyman');
  });

  it('handyman profile claims no job count when the dashboard fails', () => {
    mockQueries.handymanDashboard = failed(500);
    render(<HandymanProfilePage />);

    expect(screen.getByText('Jobs Done').previousElementSibling).toHaveTextContent('—');
  });

  it('shopper dashboard claims no status when the profile fails', async () => {
    mockQueries.shopperProfile = failed(500);
    render(<ShopperDashboardPage />);

    expect(screen.queryByText(/Complete your verification/)).not.toBeInTheDocument();
    expect(screen.queryByText('Active Orders')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockQueries.shopperProfile.refetch).toHaveBeenCalled();
  });

  it('shopper dashboard offers a retry instead of zeros', async () => {
    mockQueries.shopperDashboard = failed(500);
    render(<ShopperDashboardPage />);

    expect(screen.queryByText('Active Orders')).not.toBeInTheDocument();
    expect(screen.queryByText('Internal server error')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockQueries.shopperDashboard.refetch).toHaveBeenCalled();
  });

  it('shopper totals that are not built show no zeros and no retry', () => {
    render(<ShopperDashboardPage />);

    expect(screen.getByText(/totals aren’t available yet/)).toBeInTheDocument();
    expect(screen.queryByText('Active Orders')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('handyman profile offers a retry instead of an empty profile', async () => {
    mockQueries.handymanProfile = failed(500);
    render(<HandymanProfilePage />);

    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockQueries.handymanProfile.refetch).toHaveBeenCalled();
  });
});
