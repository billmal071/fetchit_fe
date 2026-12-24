import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { adminConsoleService } from '@/lib/admin-console';
import { adminService } from '@/lib/admin';
import { ApiError } from '@/lib/api-client';
import type { AdminPermission } from '@/types/admin-console';
import ActivityPage from '../activity/page';
import CataloguePage from '../catalogue/page';
import JobPage from '../jobs/[jobId]/page';
import JobsPage from '../jobs/page';
import MenuPage from '../menu/page';
import OverviewPage from '../page';
import ShoppingListPage from '../shopping/lists/[listId]/page';
import ShoppingListsPage from '../shopping/lists/page';
import OrderPage from '../shopping/orders/[orderId]/page';
import OrdersPage from '../shopping/page';
import UsersPage from '../users/page';
import VerificationsPage from '../verifications/page';
import WaitlistPage from '../waitlist/page';

jest.mock('next/navigation', () => ({
  useParams: () => ({ jobId: 'j1', listId: 'l1', orderId: 'o1' }),
}));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => ({ data: { username: 'Ada O' } }) }));
// The URL state, kept in memory.
jest.mock('nuqs', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react');
  const parser = { withDefault: (value: unknown) => value };
  return {
    parseAsString: parser,
    parseAsInteger: parser,
    useQueryState: (_key: string, initial: unknown) => useState(initial),
    useQueryStates: (defaults: Record<string, unknown>) => {
      const [values, setValues] = useState(defaults);
      const update = (changes: Record<string, unknown>) =>
        setValues((current) => {
          const next = { ...current };
          for (const [name, value] of Object.entries(changes)) next[name] = value ?? defaults[name];
          return next;
        });
      return [values, update];
    },
  };
});

const api = adminConsoleService;
const DAY = '2026-12-16T10:00:00Z';
const customer = { id: 'c1', username: 'bola', email: 'bola@x.com', phone: '0801' };
const shopper = {
  id: 's1',
  displayName: 'Sade',
  user: { ...customer, id: 's2', username: 'sade' },
};
const handyman = { id: 'h1', user: { ...customer, id: 'h2', username: 'emeka' } };
const market = { id: 'm1', name: 'Mile 12', city: 'Lagos', state: null };

const page = (data: unknown[], totalPages = 1) =>
  ({ success: true, data, meta: { page: 1, limit: 20, total: data.length, totalPages } }) as never;

const job = {
  id: 'j1',
  title: 'Fix sink',
  description: 'It drips',
  location: 'Lekki',
  budgetMin: '5000',
  budgetMax: '15000',
  status: 'OPEN',
  createdAt: DAY,
  customer,
  category: { id: 'k1', name: 'Plumbing' },
  assignedHandyman: null,
  _count: { applications: 1 },
  applications: [
    {
      id: 'a1',
      proposedRate: '8000',
      coverMessage: 'I can come tomorrow',
      status: 'PENDING',
      createdAt: DAY,
      handymanProfile: handyman,
    },
  ],
};

const amounts = {
  goodsEstimate: 9000,
  shopperFee: 1500,
  deliveryFee: 1500,
  serviceCharge: 450,
  vat: 259,
  customerTotal: 12709,
};

const list = {
  id: 'l1',
  reference: 'SR-1',
  status: 'ASSIGNED',
  deliveryAddress: '12 Admiralty Way',
  estimatedGoodsBudget: 9000,
  estimate: amounts,
  offerDeadline: DAY,
  createdAt: DAY,
  customer,
  shoppingLocation: market,
  _count: { items: 1, offers: 1 },
  items: [
    {
      id: 'i1',
      name: 'Tomatoes',
      brand: '',
      size: '',
      quantity: 2,
      unit: 'kg',
      estimatedUnitPrice: 4500,
    },
  ],
  offers: [
    {
      id: 'f1',
      state: 'ACCEPTED',
      shopperFee: 1500,
      etaMinutes: 45,
      expiresAt: DAY,
      createdAt: DAY,
      shopperProfile: shopper,
    },
  ],
  orders: [{ id: 'o1', reference: 'SO-1', state: 'SHOPPING_STARTED', createdAt: DAY }],
};

const order = {
  id: 'o1',
  reference: 'SO-1',
  state: 'CANCELLED',
  financials: amounts,
  cancelledAt: DAY,
  cancelledBy: 'SYSTEM',
  createdAt: DAY,
  customer,
  shopperProfile: shopper,
  shoppingLocation: market,
  request: { id: 'l1', reference: 'SR-1' },
  _count: { items: 1 },
  items: [
    {
      id: 'i1',
      name: 'Tomatoes',
      brand: '',
      size: '',
      quantity: 2,
      unit: 'kg',
      state: 'PENDING',
      customerEstimatedPrice: 4500,
    },
  ],
  events: [{ id: 'e1', type: 'OFFER_ACCEPTED', actorRole: 'SYSTEM', createdAt: DAY }],
};

const overview = {
  days: 30,
  users: { total: 14, new: 3, active: 5, suspended: 0, byRole: { CUSTOMER: 9 } },
  supply: {
    handymenVerified: 2,
    handymenPending: 1,
    shoppersApproved: 3,
    shoppersPending: 0,
    shoppersOnline: 1,
  },
  jobs: { created: 4, hired: 1, completed: 1, openWithoutApplications: 2, byStatus: { OPEN: 2 } },
  shopping: {
    created: 0,
    withOffers: 0,
    orders: 0,
    orderValue: 0,
    serviceCharge: 0,
    requestsByStatus: {},
    ordersByState: {},
  },
  customers: { posting: 2, repeat: 1 },
  waitlist: { total: 7, new: 1 },
  daily: [
    { date: '2026-12-15', signups: 1, jobs: 0, shoppingRequests: 0 },
    { date: '2026-12-16', signups: 2, jobs: 4, shoppingRequests: 0 },
  ],
};

const show = (element: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>);
const click = async (role: 'button' | 'link', name: string | RegExp) =>
  fireEvent.click(await screen.findByRole(role, { name }));
const search = (term: string) => {
  const box = screen.getByRole('searchbox');
  fireEvent.change(box, { target: { value: term } });
  fireEvent.submit(box);
};
const allow = (...permissions: AdminPermission[]) =>
  jest.spyOn(api, 'access').mockResolvedValue({ id: 'me', adminRole: 'OPERATIONS', permissions });

beforeEach(() => {
  jest.restoreAllMocks();
  allow('users.view', 'operations.view', 'operations.manage');
});

describe('overview', () => {
  beforeEach(() => {
    jest.spyOn(api, 'overview').mockResolvedValue(overview as never);
    jest.spyOn(adminService, 'getPendingHandymen').mockResolvedValue(page([]));
  });

  it('shows what needs attention, linking only to pages the role can open', async () => {
    show(<OverviewPage />);
    expect(await screen.findByText('Welcome back, Ada')).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: '2 open jobs nobody has applied for' })
    ).toHaveAttribute('href', '/admin/jobs?status=OPEN');
    expect(screen.getByText('1 handyman waiting for verification').closest('a')).toBeNull();
    expect(screen.queryByText(/shopper application/)).not.toBeInTheDocument();
    expect(screen.queryByText('Verification queue')).not.toBeInTheDocument();
  });

  it('gives shares only where there is something to count', async () => {
    show(<OverviewPage />);
    expect(await screen.findByText('1 of 4 (25%)')).toBeInTheDocument();
    expect(screen.getByText('Lists that got an offer').nextSibling).toHaveTextContent('—');
  });

  it('loads another period and shows a day’s count when pointed at', async () => {
    show(<OverviewPage />);
    await click('button', 'Last 7 days');
    await waitFor(() => expect(api.overview).toHaveBeenLastCalledWith(7));
    const chart = await screen.findByRole('img', { name: /^Sign-ups: 3 in 2 days/ });
    fireEvent.pointerDown(chart.children[1]);
    expect(screen.getByText('16 Dec: 2')).toBeInTheDocument();
    fireEvent.pointerLeave(chart);
    expect(screen.getByText('3 total')).toBeInTheDocument();
  });
});

describe('users', () => {
  it('searches, filters and pages, going back to page 1 on a new filter', async () => {
    const user = {
      ...customer,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      createdAt: DAY,
      deletedAt: DAY,
    };
    const users = jest.spyOn(api, 'users').mockResolvedValue(page([user], 3));
    show(<UsersPage />);
    expect(await screen.findByRole('link', { name: /bola/ })).toHaveAttribute(
      'href',
      '/admin/users/c1'
    );
    expect(screen.getByText('Closed', { selector: 'span' })).toBeInTheDocument();
    await click('button', 'Next');
    await waitFor(() =>
      expect(users).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
    );
    await click('button', 'Handymen');
    fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'CLOSED' } });
    search(' bola ');
    await waitFor(() =>
      expect(users).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'bola', role: 'HANDYMAN', status: 'CLOSED', page: 1 })
      )
    );
  });

  it('says why a list didn’t load and tries again', async () => {
    const users = jest.spyOn(api, 'users').mockRejectedValueOnce(new ApiError('No luck', 500));
    show(<UsersPage />);
    expect(await screen.findByText(/No luck/)).toBeInTheDocument();
    users.mockResolvedValue(page([]));
    await click('button', /try again/i);
    expect(await screen.findByText('No accounts match this.')).toBeInTheDocument();
  });
});

describe('jobs', () => {
  it('lists jobs with who posted them and filters by status', async () => {
    const jobs = jest.spyOn(api, 'jobs').mockResolvedValue(page([job]));
    show(<JobsPage />);
    expect(await screen.findByText('Plumbing · Lekki · 1 applicant')).toBeInTheDocument();
    await click('button', 'Cancelled');
    await waitFor(() =>
      expect(jobs).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'CANCELLED' }))
    );
  });

  it('shows a job and cancels it with a reason', async () => {
    jest.spyOn(api, 'job').mockResolvedValue(job as never);
    const cancel = jest.spyOn(api, 'cancelJob').mockResolvedValue(job as never);
    show(<JobPage />);
    expect(await screen.findByText('I can come tomorrow')).toBeInTheDocument();
    expect(screen.getByText(/Asked for ₦8,000/)).toBeInTheDocument();
    expect(screen.getByText('Nobody hired')).toBeInTheDocument();
    await click('button', 'Cancel job');
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Reason'), { target: { value: 'Unsafe' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Yes, cancel it' }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('j1', 'Unsafe'));
  });

  it.each([
    ['a finished job', { ...job, status: 'COMPLETED' }, ['operations.manage']],
    ['an admin who may only look', job, ['operations.view']],
  ] as const)('offers no cancelling for %s', async (_case, shown, permissions) => {
    allow(...permissions);
    jest.spyOn(api, 'job').mockResolvedValue(shown as never);
    show(<JobPage />);
    await screen.findByText('It drips');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Cancel job' })).not.toBeInTheDocument()
    );
  });
});

describe('shopping', () => {
  it('lists orders and lists', async () => {
    const orders = jest.spyOn(api, 'shoppingOrders').mockResolvedValue(page([order]));
    const { unmount } = show(<OrdersPage />);
    expect(await screen.findByText('bola with Sade · Mile 12 · 1 item')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter by stage'), { target: { value: 'COMPLETED' } });
    // The order's status is called `state` in the API.
    await waitFor(() =>
      expect(orders).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'COMPLETED' }))
    );
    unmount();

    const lists = jest.spyOn(api, 'shoppingRequests').mockResolvedValue(page([list]));
    show(<ShoppingListsPage />);
    expect(await screen.findByText('bola · Mile 12 · 1 item · 1 offer')).toBeInTheDocument();
    await click('button', 'Expired');
    await waitFor(() =>
      expect(lists).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'EXPIRED' }))
    );
  });

  it('shows a list with its offers and the order it became', async () => {
    jest.spyOn(api, 'shoppingRequest').mockResolvedValue(list as never);
    show(<ShoppingListPage />);
    expect(await screen.findByText('Tomatoes')).toBeInTheDocument();
    expect(screen.getByText(/Fee ₦1,500 · 45 min/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /SO-1/ })).toHaveAttribute(
      'href',
      '/admin/shopping/orders/o1'
    );
    expect(screen.queryByText(/Your items/)).not.toBeInTheDocument();
  });

  it('shows an order and why it was cancelled', async () => {
    jest.spyOn(api, 'shoppingOrder').mockResolvedValue(order as never);
    show(<OrderPage />);
    expect(await screen.findByText(/the shopper didn’t confirm in time/)).toBeInTheDocument();
    expect(screen.getByText('Offer accepted')).toBeInTheDocument();
    expect(screen.getByText('Automatic')).toBeInTheDocument();
  });
});

describe('catalogue', () => {
  const item = { ...market, isActive: true, providers: 2, uses: 5, updatedAt: DAY };

  it('adds a market, and switches one off only after confirming', async () => {
    jest.spyOn(api, 'catalogue').mockResolvedValue([item]);
    const create = jest.spyOn(api, 'createCatalogueItem').mockResolvedValue({});
    const update = jest.spyOn(api, 'updateCatalogueItem').mockResolvedValue({});
    show(<CataloguePage />);
    await click('button', 'Markets');
    expect(await screen.findByText('2 shoppers · 5 shopping lists')).toBeInTheDocument();

    await click('button', 'Add market');
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Add' }));
    expect(dialog.getByText('Enter a name')).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'Makola' } });
    fireEvent.change(dialog.getByLabelText('City (optional)'), { target: { value: 'Accra' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith('markets', { name: 'Makola', city: 'Accra' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await click('button', 'Switch off Mile 12');
    expect(update).not.toHaveBeenCalled();
    const confirm = within(await screen.findByRole('alertdialog'));
    fireEvent.click(confirm.getByRole('button', { name: 'Switch off' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('markets', 'm1', { isActive: false }));
  });
});

describe('records', () => {
  it('shows what people on the waitlist answered', async () => {
    const entry = {
      id: 'w1',
      fullName: 'Tunde A',
      email: 't@x.com',
      city: 'Accra',
      role: 'HANDYMAN',
      mainSkill: 'AC repair',
      createdAt: DAY,
    };
    const waitlist = jest.spyOn(api, 'waitlist').mockResolvedValue(page([entry]));
    show(<WaitlistPage />);
    expect(await screen.findByText('AC repair')).toBeInTheDocument();
    await click('button', 'Shoppers');
    await waitFor(() =>
      expect(waitlist).toHaveBeenLastCalledWith(expect.objectContaining({ role: 'SHOPPER' }))
    );
  });

  it('filters the activity log by who and what', async () => {
    const entry = {
      id: 'x1',
      action: 'USER_SUSPEND',
      entity: 'User',
      entityId: 'c1',
      details: { reason: 'No-show' },
      createdAt: DAY,
      user: { ...customer, id: 'me', username: 'ada', role: 'ADMIN' },
    };
    const logs = jest.spyOn(api, 'auditLogs').mockResolvedValue(page([entry]));
    jest.spyOn(api, 'auditActions').mockResolvedValue(['USER_SUSPEND']);
    show(<ActivityPage />);
    expect(await screen.findByText('Reason: No-show')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/admin/users/c1');
    await screen.findByRole('option', { name: 'Suspended a user' });
    fireEvent.change(screen.getByLabelText('Filter by what happened'), {
      target: { value: 'USER_SUSPEND' },
    });
    await click('button', 'Admins');
    await waitFor(() =>
      expect(logs).toHaveBeenLastCalledWith(
        expect.objectContaining({ actor: 'ADMIN', action: 'USER_SUSPEND' })
      )
    );
  });

  it('filters handymen by verification status, with the queue as the default', async () => {
    const pending = jest.spyOn(adminService, 'getPendingHandymen').mockResolvedValue(page([]));
    show(<VerificationsPage />);
    await screen.findByText('No handymen are waiting for verification right now.');
    expect(pending).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
    await click('button', 'Rejected');
    await waitFor(() =>
      expect(pending).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'REJECTED' }))
    );
  });
});

it('lists in the menu only the sections the role includes', async () => {
  show(<MenuPage />);
  expect(await screen.findByRole('link', { name: /^Users/ })).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /^Admin team/ })).not.toBeInTheDocument()
  );
  expect(screen.getByRole('link', { name: /^Handyman jobs/ })).toBeInTheDocument();
});
