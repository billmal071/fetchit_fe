import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';
import { adminFeatureFlagService } from '@/lib/feature-flags';
import { UserRole } from '@/types/auth';
import type { AdminFeatureFlag } from '@/types/feature-flags';
import AdminFeatureFlagsPage from '../page';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() },
}));

jest.mock('@/lib/feature-flags', () => ({
  ...jest.requireActual('@/lib/feature-flags'),
  adminFeatureFlagService: { list: jest.fn(), update: jest.fn() },
}));

const service = adminFeatureFlagService as jest.Mocked<typeof adminFeatureFlagService>;

const flags: AdminFeatureFlag[] = [
  {
    key: 'shopper_marketplace',
    description: 'Shopper request browsing and offers',
    enabled: true,
    allowedRoles: [],
    updatedAt: '2026-11-20T10:00:00.000Z',
    updatedBy: { id: 'u1', username: 'ada' },
  },
  {
    key: 'shopper_orders',
    description: 'Shopper order fulfilment',
    enabled: false,
    allowedRoles: [UserRole.PERSONAL_SHOPPER],
    updatedAt: '2026-11-21T10:00:00.000Z',
    updatedBy: null,
  },
  {
    key: 'handyman_application_flows',
    description: 'Handyman apply / withdraw',
    enabled: true,
    allowedRoles: [],
    updatedAt: '2026-11-22T10:00:00.000Z',
    updatedBy: { id: 'u2', username: 'bob' },
  },
];

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={client}>
      <AdminFeatureFlagsPage />
    </QueryClientProvider>
  );
  return { ...utils, client };
}

const sw = (name: RegExp) => screen.getByRole('switch', { name });
const card = (label: string) => screen.getByRole('group', { name: label });

describe('AdminFeatureFlagsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.list.mockResolvedValue(flags);
  });

  it('renders a card per flag with label, description, switch, roles and last updated', async () => {
    renderPage();
    expect(
      await screen.findByRole('heading', { name: /shopper marketplace/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Shopper request browsing and offers')).toBeInTheDocument();
    expect(sw(/shopper marketplace/i)).toBeChecked();
    expect(sw(/shopper orders/i)).not.toBeChecked();
    const orders = within(card('Shopper orders'));
    expect(orders.getByRole('checkbox', { name: 'Personal shopper' })).toBeChecked();
    expect(orders.getByRole('checkbox', { name: 'Customer' })).not.toBeChecked();
    expect(within(card('Shopper marketplace')).getByText(/everyone/i)).toBeInTheDocument();
    expect(
      within(card('Shopper marketplace')).getByText(/last updated .* by ada/i)
    ).toBeInTheDocument();
    expect(orders.getByText(/by system/i)).toBeInTheDocument();
  });

  it('shows a loading skeleton, then an error with retry', async () => {
    service.list.mockRejectedValueOnce(new ApiError('Server exploded', 500, 'Error'));
    renderPage();
    expect(await screen.findByText('Server exploded')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(
      await screen.findByRole('heading', { name: /shopper marketplace/i })
    ).toBeInTheDocument();
    expect(service.list).toHaveBeenCalledTimes(2);
  });

  it('shows "Admins only" on 403', async () => {
    service.list.mockRejectedValue(new ApiError('Forbidden', 403, 'Forbidden'));
    renderPage();
    expect(await screen.findByText('Admins only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
  });

  it('confirms turning a flag off ("for everyone") and sends only { enabled }', async () => {
    const updated = { ...flags[0], enabled: false, updatedAt: '2026-11-25T10:00:00.000Z' };
    service.update.mockResolvedValue(updated);
    // The save revalidates the list: the server now answers with the new row.
    service.list.mockResolvedValueOnce(flags).mockResolvedValue([updated, flags[1], flags[2]]);
    renderPage();
    await userEvent.click(await screen.findByRole('switch', { name: /shopper marketplace/i }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Turn off Shopper marketplace for everyone?')
    ).toBeInTheDocument();
    expect(service.update).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm/i }));

    await waitFor(() => expect(service.update).toHaveBeenCalledTimes(1));
    expect(service.update).toHaveBeenCalledWith('shopper_marketplace', { enabled: false });
    expect(toast.success).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(sw(/shopper marketplace/i)).not.toBeChecked());
  });

  it('cancelling the dialog sends nothing and returns focus to the switch', async () => {
    renderPage();
    const toggle = await screen.findByRole('switch', { name: /shopper marketplace/i });
    await userEvent.click(toggle);
    await userEvent.click(await screen.findByRole('button', { name: /cancel/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(service.update).not.toHaveBeenCalled();
    await waitFor(() => expect(toggle).toHaveFocus());
  });

  it('turning a flag on says who can use it', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('switch', { name: /shopper orders/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Turn on Shopper orders?')).toBeInTheDocument();
    expect(within(dialog).getByText(/personal shopper/i)).toBeInTheDocument();
  });

  it('sends only allowedRoles when roles change; none checked means everyone', async () => {
    service.update.mockResolvedValue({
      ...flags[0],
      allowedRoles: [UserRole.CUSTOMER, UserRole.HANDYMAN],
    });
    renderPage();
    const marketplace = within(await screen.findByRole('group', { name: 'Shopper marketplace' }));
    const saveRoles = marketplace.getByRole('button', { name: /save roles/i });
    expect(saveRoles).toBeDisabled();
    await userEvent.click(marketplace.getByRole('checkbox', { name: 'Handyman' }));
    await userEvent.click(marketplace.getByRole('checkbox', { name: 'Customer' }));
    await userEvent.click(saveRoles);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/customer, handyman/i)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm/i }));
    await waitFor(() =>
      expect(service.update).toHaveBeenCalledWith('shopper_marketplace', {
        allowedRoles: [UserRole.CUSTOMER, UserRole.HANDYMAN],
      })
    );
  });

  it("keeps an unsaved roles selection when another admin's change arrives, and says so", async () => {
    const { client } = renderPage();
    await screen.findByRole('heading', { name: /shopper marketplace/i });
    const market = within(card('Shopper marketplace'));
    await userEvent.click(market.getByRole('checkbox', { name: 'Customer' }));
    expect(market.getByRole('checkbox', { name: 'Customer' })).toBeChecked();

    // another admin limits the same flag to Handyman while this draft is unsaved
    service.list.mockResolvedValue(
      flags.map((f) =>
        f.key === 'shopper_marketplace'
          ? {
              ...f,
              allowedRoles: [UserRole.HANDYMAN],
              updatedAt: '2026-12-02T09:00:00.000Z',
              updatedBy: { id: 'u9', username: 'grace' },
            }
          : f
      )
    );
    await act(async () => {
      await client.invalidateQueries();
    });

    await within(card('Shopper marketplace')).findByText(/changed while you were editing/i);
    // the selection was not thrown away
    expect(
      within(card('Shopper marketplace')).getByRole('checkbox', { name: 'Customer' })
    ).toBeChecked();
    expect(
      within(card('Shopper marketplace')).getByText(/changed while you were editing/i)
    ).toBeInTheDocument();
  });

  it('keeps an unsaved roles selection when a background refresh fails, with an inline retry', async () => {
    const { client } = renderPage();
    await screen.findByRole('heading', { name: /shopper marketplace/i });
    await userEvent.click(
      within(card('Shopper marketplace')).getByRole('checkbox', { name: 'Customer' })
    );

    service.list.mockRejectedValue(new ApiError('Boom', 500));
    await act(async () => {
      await client.invalidateQueries();
    });

    expect(await screen.findByText('Boom')).toBeInTheDocument();
    // the cards were not unmounted: the selection is still there
    expect(
      within(card('Shopper marketplace')).getByRole('checkbox', { name: 'Customer' })
    ).toBeChecked();

    service.list.mockResolvedValue(flags);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.queryByText('Boom')).not.toBeInTheDocument());
    expect(
      within(card('Shopper marketplace')).getByRole('checkbox', { name: 'Customer' })
    ).toBeChecked();
  });

  it('a clean card follows the roles another admin saved', async () => {
    const { client } = renderPage();
    await screen.findByRole('heading', { name: /shopper marketplace/i });
    service.list.mockResolvedValue(
      flags.map((f) =>
        f.key === 'shopper_marketplace'
          ? { ...f, allowedRoles: [UserRole.HANDYMAN], updatedAt: '2026-12-02T09:00:00.000Z' }
          : f
      )
    );
    await act(async () => {
      await client.invalidateQueries();
    });
    await waitFor(() =>
      expect(
        within(card('Shopper marketplace')).getByRole('checkbox', { name: 'Handyman' })
      ).toBeChecked()
    );
    expect(
      within(card('Shopper marketplace')).queryByText(/changed while you were editing/i)
    ).not.toBeInTheDocument();
  });

  it('unchecking every role confirms "everyone" and sends an empty list', async () => {
    service.update.mockResolvedValue({ ...flags[1], allowedRoles: [] });
    renderPage();
    const orders = within(await screen.findByRole('group', { name: 'Shopper orders' }));
    await userEvent.click(orders.getByRole('checkbox', { name: 'Personal shopper' }));
    await userEvent.click(orders.getByRole('button', { name: /save roles/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/everyone/i)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm/i }));
    await waitFor(() =>
      expect(service.update).toHaveBeenCalledWith('shopper_orders', { allowedRoles: [] })
    );
  });

  it('shows the server reason (displayMessage) and a toast on a 422, keeping the draft', async () => {
    service.update.mockRejectedValue(
      new ApiError('Validation failed', 422, 'Unprocessable', '/p', undefined, [
        { field: 'allowedRoles', message: 'roles must be unique' },
      ] as never)
    );
    renderPage();
    const orders = within(await screen.findByRole('group', { name: 'Shopper orders' }));
    await userEvent.click(orders.getByRole('checkbox', { name: 'Customer' }));
    await userEvent.click(orders.getByRole('button', { name: /save roles/i }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /confirm/i })
    );
    expect(await screen.findByText(/Validation failed: roles must be unique/)).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Validation failed: roles must be unique');
    expect(orders.getByRole('checkbox', { name: 'Customer' })).toBeChecked();
  });

  it('falls back to a message when the error has no reason', async () => {
    service.update.mockRejectedValue(new ApiError('', 409, 'Conflict'));
    renderPage();
    await userEvent.click(await screen.findByRole('switch', { name: /shopper marketplace/i }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /confirm/i })
    );
    expect(await screen.findByText(/could not update the feature flag/i)).toBeInTheDocument();
  });

  it('sends one PATCH on a double click of Confirm and disables controls while saving', async () => {
    let resolve!: (flag: AdminFeatureFlag) => void;
    service.update.mockReturnValue(new Promise((r) => (resolve = r)));
    renderPage();
    await userEvent.click(await screen.findByRole('switch', { name: /shopper marketplace/i }));
    const confirm = within(await screen.findByRole('dialog')).getByRole('button', {
      name: /confirm/i,
    });
    await userEvent.dblClick(confirm);
    expect(service.update).toHaveBeenCalledTimes(1);
    // The open modal hides the page from the a11y tree, hence `hidden`.
    expect(screen.getByRole('switch', { name: /shopper orders/i, hidden: true })).toBeDisabled();
    expect(screen.getAllByRole('checkbox', { hidden: true })[0]).toBeDisabled();
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: /confirm/i })
    ).toBeDisabled();
    resolve({ ...flags[0], enabled: false });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it("after saving roles (Save roles now disabled) focus moves to that card's status line", async () => {
    const updated = {
      ...flags[0],
      allowedRoles: [UserRole.CUSTOMER],
      updatedAt: '2026-11-26T10:00:00.000Z',
    };
    service.update.mockResolvedValue(updated);
    service.list.mockResolvedValueOnce(flags).mockResolvedValue([updated, flags[1], flags[2]]);
    renderPage();
    const marketplace = within(await screen.findByRole('group', { name: 'Shopper marketplace' }));
    await userEvent.click(marketplace.getByRole('checkbox', { name: 'Customer' }));
    await userEvent.click(marketplace.getByRole('button', { name: /save roles/i }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /confirm/i })
    );
    await waitFor(() => expect(marketplace.getByText(/last updated/i)).toHaveFocus());
  });
});

describe('admin feature flags with none defined', () => {
  it('says so instead of showing a blank page', async () => {
    service.list.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No feature flags yet')).toBeInTheDocument();
  });

  it('keeps the error and retry visible when a refresh of the empty list fails', async () => {
    service.list.mockResolvedValue([]);
    const { client } = renderPage();
    await screen.findByText('No feature flags yet');

    service.list.mockRejectedValue(new ApiError('Boom', 500));
    await act(async () => {
      await client.invalidateQueries();
    });

    expect(await screen.findByText('Boom')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeEnabled();
  });
});
