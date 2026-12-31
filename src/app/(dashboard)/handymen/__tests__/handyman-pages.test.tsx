import { fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import type { HandymanApplication, ServiceRequest } from '@/types/handyman';
import { resetAcceptanceNoticeMemory, markAcceptanceNoticeSeen } from '@/lib/handyman-adapters';
import DashboardPage from '../page';
import ServicesPage from '../services/page';

const mockPush = jest.fn();
const mockSetTab = jest.fn();
let mockTab = 'new';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('nuqs', () => ({
  parseAsStringLiteral: () => ({ withDefault: () => ({}) }),
  useQueryState: () => [mockTab, mockSetTab],
}));

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() },
}));

const mockHooks = {
  applications: [] as HandymanApplication[],
  browse: [] as ServiceRequest[],
};

const idle = { isPending: false, mutate: jest.fn() };

jest.mock('@/hooks/use-handyman', () => ({
  useApplyToRequest: () => idle,
  useStartRequest: () => idle,
  useCompleteRequest: () => idle,
  useCancelAssignedRequest: () => idle,
  useWithdrawApplication: () => idle,
  useHandymanProfile: () => ({ data: { verificationStatus: 'VERIFIED' } }),
  useHandymanDashboard: () => ({
    data: { verificationStatus: 'VERIFIED', newRequests: [] },
    isLoading: false,
    isError: false,
  }),
  useHandymanApplications: () => ({ data: mockHooks.applications, isLoading: false }),
  useBrowseRequests: () => ({
    data: { data: mockHooks.browse },
    isLoading: false,
    isError: false,
  }),
  useAssignedRequests: () => ({ data: { data: [] }, isLoading: false, isError: false }),
}));

// The mocked current user's lastLoginAt is 2026-11-25T12:00:00.000Z.
const AFTER = '2026-11-25T12:30:00.000Z';

jest.mock('@/hooks/use-user', () => ({
  useCurrentUser: () => ({ data: { username: 'Bola', lastLoginAt: '2026-11-25T12:00:00.000Z' } }),
}));

function request(id: string, status: string, name: string): ServiceRequest {
  return {
    id,
    customerId: `cust-${id}`,
    title: `Job ${name}`,
    description: `Fix thing for ${name}`,
    status,
    customer: { id: `cust-${id}`, username: name },
  } as unknown as ServiceRequest;
}

function application(
  status: string,
  req: ServiceRequest,
  overrides: Partial<HandymanApplication> = {}
): HandymanApplication {
  return {
    id: `app-${req.id}`,
    serviceRequestId: req.id,
    status,
    updatedAt: AFTER,
    serviceRequest: req,
    ...overrides,
  } as HandymanApplication;
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  resetAcceptanceNoticeMemory();
  mockTab = 'new';
  mockHooks.applications = [];
  mockHooks.browse = [];
});

describe.each([
  ['services page (New tab)', ServicesPage],
  ['dashboard page', DashboardPage],
])('handyman %s', (_label, Page) => {
  it('shows "Customer declined" with no Apply for an explicit decline of a still-OPEN job', () => {
    // Decline only rejects the application: the request stays OPEN, unmodified.
    const open = { ...request('r7', 'OPEN', 'Declined Dayo'), updatedAt: '2026-11-25T11:00:00.000Z' };
    mockHooks.browse = [open];
    mockHooks.applications = [application('REJECTED', open)];

    render(<Page />);

    expect(screen.getAllByText('Declined Dayo')).toHaveLength(1);
    expect(screen.getByText(/customer declined/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument();
    expect(screen.queryByText(/waiting for customer approval/i)).not.toBeInTheDocument();
  });

  it('offers Apply, not "Customer declined", for a rejected application on a reopened job', () => {
    // The request changed after the rejection (accepted handyman cancelled).
    const reopened = {
      ...request('r1', 'OPEN', 'Reopened Rita'),
      updatedAt: '2026-11-25T12:45:00.000Z',
    };
    mockHooks.browse = [reopened];
    mockHooks.applications = [application('REJECTED', reopened)];

    render(<Page />);

    expect(screen.getByText('Reopened Rita')).toBeInTheDocument();
    expect(screen.getAllByText('Reopened Rita')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled();
    expect(screen.queryByText(/customer declined/i)).not.toBeInTheDocument();
  });

  it('shows "Customer declined" with no Apply for a job given to someone else this session', () => {
    const taken = request('r2', 'ASSIGNED', 'Taken Tunde');
    mockHooks.applications = [application('REJECTED', taken)];

    render(<Page />);

    expect(screen.getByText('Taken Tunde')).toBeInTheDocument();
    expect(screen.getByText(/customer declined/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument();
  });

  it('does not list an accepted application’s request as a new request', () => {
    const accepted = request('r3', 'IN_PROGRESS', 'Accepted Ade');
    mockHooks.browse = [accepted];
    mockHooks.applications = [
      application('ACCEPTED', accepted, { updatedAt: '2026-11-25T11:00:00.000Z' }),
    ];

    render(<Page />);

    expect(screen.queryByText('Accepted Ade')).not.toBeInTheDocument();
  });
});

describe('handyman services page redirect', () => {
  it('does not bounce again on the New tab once the acceptance was already announced', () => {
    const assigned = request('r4', 'ASSIGNED', 'Assigned Ada');
    const accepted = application('ACCEPTED', assigned);
    mockHooks.applications = [accepted];
    markAcceptanceNoticeSeen(accepted.id);

    render(<ServicesPage />);

    expect(mockSetTab).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('does not push from the dashboard either once the acceptance was announced', () => {
    const assigned = request('r6', 'ASSIGNED', 'Assigned Ada');
    const accepted = application('ACCEPTED', assigned);
    mockHooks.applications = [accepted];
    markAcceptanceNoticeSeen(accepted.id);

    render(<DashboardPage />);

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('redirects once to Ongoing for an acceptance that was not announced yet', () => {
    const assigned = request('r5', 'ASSIGNED', 'Assigned Ada');
    mockHooks.applications = [application('ACCEPTED', assigned)];

    render(<ServicesPage />);

    expect(mockSetTab).toHaveBeenCalledTimes(1);
    expect(mockSetTab).toHaveBeenCalledWith('ongoing');
  });
});

describe.each([
  ['services page (New tab)', ServicesPage],
  ['dashboard page', DashboardPage],
])('hiding a new request on the %s', (_label, Page) => {
  it('calls it Hide and says it is only on this page', () => {
    mockHooks.browse = [request('h1', 'OPEN', 'Hidden Hassan')];
    render(<Page />);

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));

    expect(screen.queryByText('Hidden Hassan')).not.toBeInTheDocument();
    expect(toast.info).toHaveBeenCalledWith('Request hidden', {
      description: 'Only on this page: it comes back when you reload. The customer isn’t told.',
    });
  });
});
