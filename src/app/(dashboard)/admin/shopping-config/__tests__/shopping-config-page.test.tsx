import { act, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';
import { adminShoppingConfigService } from '@/lib/admin-shopping-config';
import type { ShoppingConfig } from '@/types/shopping-config';
import AdminShoppingConfigPage from '../page';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() },
}));

jest.mock('@/lib/admin-shopping-config', () => ({
  adminShoppingConfigService: { get: jest.fn(), update: jest.fn() },
}));

const service = adminShoppingConfigService as jest.Mocked<typeof adminShoppingConfigService>;

// These tests type into several inputs and open dialogs; on a busy machine that can pass the
// default 1 s findBy/waitFor limit and fail intermittently. A longer limit only affects failures.
configure({ asyncUtilTimeout: 3000 });

const config: ShoppingConfig = {
  minShopperFee: 1000,
  maxShopperFee: 5000,
  deliveryFee: 1500,
  serviceChargePercent: 7.5,
  vatPercent: 7.5,
  priceBufferPercent: 10,
  offerWindowMinutes: 1440,
  shopperAcceptWindowMinutes: 30,
  offerAcceptanceWindowMinutes: 60,
  updatedAt: '2026-11-20T10:00:00.000Z',
  updatedBy: { id: 'u1', username: 'ada' },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={client}>
      <AdminShoppingConfigPage />
    </QueryClientProvider>
  );
  return { ...utils, client };
}

/** Another admin saves: the next fetch returns a newer version. */
async function externalUpdate(client: QueryClient, changes: Partial<ShoppingConfig>) {
  service.get.mockResolvedValue({
    ...config,
    ...changes,
    updatedAt: '2026-11-29T09:00:00.000Z',
    updatedBy: { id: 'u2', username: 'grace' },
  });
  await act(async () => {
    await client.invalidateQueries();
  });
}

const field = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement;
const save = () => screen.getByRole('button', { name: /save changes/i });

/**
 * After a dialog closes the page moves focus on the next animation frame. A real person cannot
 * type within one frame, but a test can: the frame would land mid-typing and steal focus,
 * leaving the field half typed. Let it pass before typing again.
 */
async function afterDialogClosed() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

async function setValue(label: RegExp, value: string) {
  const input = field(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe('AdminShoppingConfigPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.get.mockResolvedValue(config);
  });

  it('renders the loaded values, hints and last updated line', async () => {
    renderPage();
    expect(await screen.findByLabelText(/delivery fee/i)).toHaveValue('1500');
    expect(field(/^minimum shopper fee/i)).toHaveValue('1000');
    expect(field(/^vat/i)).toHaveValue('7.5');
    expect(field(/bidding window/i)).toHaveValue('1440');
    expect(screen.getByText(/1,440 min = 24 h/)).toBeInTheDocument();
    expect(screen.getByText(/last updated .* by ada/i)).toBeInTheDocument();
    expect(screen.getByText(/existing ones keep their snapshot/i)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('shows "system" when nobody has updated it', async () => {
    service.get.mockResolvedValue({ ...config, updatedBy: null });
    renderPage();
    expect(await screen.findByText(/by system/i)).toBeInTheDocument();
  });

  it('sends only the changed fields after confirming, listing them in the dialog', async () => {
    service.update.mockResolvedValue({ ...config, deliveryFee: 2000, vatPercent: 5 });
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await setValue(/^vat/i, '5');
    expect(save()).toBeEnabled();
    await userEvent.click(save());

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog)
        .getByText(/delivery fee:/i)
        .closest('li')
    ).toHaveTextContent('₦1,500 -> ₦2,000');
    expect(within(dialog).getByText(/^vat:/i).closest('li')).toHaveTextContent('7.5% -> 5%');
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(2);
    expect(service.update).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: /confirm and save/i }));
    await waitFor(() =>
      expect(service.update).toHaveBeenCalledWith({
        deliveryFee: 2000,
        vatPercent: 5,
        // the version the form was loaded from, so the server can refuse a stale edit
        expectedUpdatedAt: config.updatedAt,
      })
    );
    expect(toast.success).toHaveBeenCalledWith('Shopping configuration updated');
  });

  it('shows an inline error and disables save when min exceeds max', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/^minimum shopper fee/i, '9000');
    expect(await screen.findByText(/must not be more than/i)).toBeInTheDocument();
    expect(field(/^minimum shopper fee/i)).toHaveAttribute('aria-invalid', 'true');
    expect(save()).toBeDisabled();
  });

  it('validates a percentage out of range inline', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/^vat/i, '101');
    expect(await screen.findByText(/between 0 and 100/i)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('shows the server 422 message in an alert and a toast, keeping the draft', async () => {
    const reason = 'minShopperFee (4000) must not be more than maxShopperFee (3000)';
    const message = `Invalid shopping configuration: ${reason}`;
    // the real 422 envelope: top-level message has no reason, details.errors does
    service.update.mockRejectedValue(
      new ApiError('Invalid shopping configuration', 422, undefined, undefined, undefined, {
        errors: [{ field: 'minShopperFee', message: reason }],
      })
    );
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/^maximum shopper fee/i, '3500');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(toast.error).toHaveBeenCalledWith(message);
    expect(field(/^maximum shopper fee/i)).toHaveValue('3500');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends one PATCH when "Confirm and save" is clicked twice quickly', async () => {
    let resolve!: (value: ShoppingConfig) => void;
    service.update.mockImplementation(() => new Promise((r) => (resolve = r)));
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    const confirm = await screen.findByRole('button', { name: /confirm and save/i });
    await Promise.all([userEvent.click(confirm), userEvent.click(confirm)]);
    expect(service.update).toHaveBeenCalledTimes(1);
    resolve({
      ...config,
      deliveryFee: 2000,
      updatedAt: '2026-11-28T10:00:00.000Z',
    } as ShoppingConfig);
  });

  it('gives focus back to "Save changes" when the confirm dialog is cancelled', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /^cancel$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(save()).toHaveFocus());
  });

  it('Reset stays enabled when the only edit is one that cannot be parsed', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, 'abc');
    expect(save()).toBeDisabled();
    const reset = screen.getByRole('button', { name: /reset/i });
    expect(reset).toBeEnabled();
    await userEvent.click(reset);
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(reset).toBeDisabled();
  });

  it('keeps focus on the page (the status line), not <body>, after a successful save', async () => {
    service.update.mockResolvedValue({
      ...config,
      deliveryFee: 2000,
      updatedAt: '2026-11-28T10:00:00.000Z',
    } as ShoppingConfig);
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  });

  it('scrolls the "Last updated" line into view and focuses it after a successful save', async () => {
    // jsdom has no layout and no scrollIntoView; the page calls it so the line is not left
    // under the sticky top bar, so assert the call.
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      service.update.mockResolvedValue({
        ...config,
        deliveryFee: 2000,
        updatedAt: '2026-11-28T10:00:00.000Z',
      });
      renderPage();
      await screen.findByLabelText(/delivery fee/i);
      const status = document.querySelector<HTMLElement>('[data-config-status]');
      expect(status).not.toBeNull();
      await setValue(/delivery fee/i, '2000');
      await userEvent.click(save());
      await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));

      await waitFor(() => expect(status).toHaveFocus());
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
      expect(scrollIntoView.mock.contexts[0]).toBe(status);
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it('Reset restores the loaded values', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '9');
    await userEvent.click(screen.getByRole('button', { name: /reset/i }));
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(save()).toBeDisabled();
  });

  it('keeps an unsaved edit when another admin saves, and blocks saving until the latest is loaded', async () => {
    const { client } = renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');

    await externalUpdate(client, { vatPercent: 5 });

    expect(await screen.findByText(/changed while you were editing/i)).toBeInTheDocument();
    expect(
      screen.getByText(/by grace/i, { selector: 'p:not([data-config-status])' })
    ).toBeInTheDocument();
    // my draft survives, the other admin's value is not applied over it yet
    expect(field(/delivery fee/i)).toHaveValue('2000');
    expect(field(/^vat/i)).toHaveValue('7.5');
    expect(save()).toBeDisabled();

    await userEvent.click(
      screen.getByRole('button', { name: /discard my edits and load the latest/i })
    );
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(field(/^vat/i)).toHaveValue('5');
    expect(screen.queryByText(/changed while you were editing/i)).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it("follows another admin's save when there is nothing unsaved", async () => {
    const { client } = renderPage();
    await screen.findByLabelText(/delivery fee/i);

    await externalUpdate(client, { vatPercent: 5 });

    await waitFor(() => expect(field(/^vat/i)).toHaveValue('5'));
    expect(screen.queryByText(/changed while you were editing/i)).not.toBeInTheDocument();
  });

  it('Reset also clears the conflict notice and shows the latest values', async () => {
    const { client } = renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await externalUpdate(client, { vatPercent: 5 });
    await screen.findByText(/changed while you were editing/i);

    await userEvent.click(screen.getByRole('button', { name: /reset/i }));

    await waitFor(() => expect(field(/^vat/i)).toHaveValue('5'));
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(screen.queryByText(/changed while you were editing/i)).not.toBeInTheDocument();
  });

  it('sends the latest version as expectedUpdatedAt after loading it, and the saved one on the next save', async () => {
    const { client } = renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await externalUpdate(client, { vatPercent: 5 });
    await userEvent.click(
      await screen.findByRole('button', { name: /discard my edits and load the latest/i })
    );

    const saved = {
      ...config,
      vatPercent: 6,
      updatedAt: '2026-11-29T10:00:00.000Z',
    };
    service.update.mockResolvedValueOnce(saved);
    await setValue(/^vat/i, '6');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));
    await waitFor(() =>
      expect(service.update).toHaveBeenLastCalledWith({
        vatPercent: 6,
        expectedUpdatedAt: '2026-11-29T09:00:00.000Z',
      })
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await afterDialogClosed();

    // the next edit is made against what that save stored
    service.update.mockResolvedValueOnce({ ...saved, vatPercent: 7 });
    await setValue(/^vat/i, '7');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));
    await waitFor(() =>
      expect(service.update).toHaveBeenLastCalledWith({
        vatPercent: 7,
        expectedUpdatedAt: '2026-11-29T10:00:00.000Z',
      })
    );
  });

  it('on a 409 stale refusal keeps the edit, refetches, and offers to load the latest', async () => {
    const message =
      'The shopping configuration was changed by someone else after you loaded it. Reload it and apply your edit again.';
    service.update.mockRejectedValue(
      new ApiError(message, 409, 'Conflict', undefined, 'SHOPPING_CONFIG_STALE', {
        currentUpdatedAt: '2026-11-29T09:00:00.000Z',
      })
    );
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    // the other admin's save lands before ours is sent; the refetch after the 409 returns it
    service.get.mockResolvedValue({
      ...config,
      vatPercent: 5,
      updatedAt: '2026-11-29T09:00:00.000Z',
      updatedBy: { id: 'u2', username: 'grace' },
    });
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(await screen.findByText(/changed while you were editing/i)).toBeInTheDocument();
    // one notice, not a second "Not saved" alert on top of it
    expect(screen.queryByText(/^not saved$/i)).not.toBeInTheDocument();
    expect(field(/delivery fee/i)).toHaveValue('2000');
    expect(save()).toBeDisabled();
    expect(service.get).toHaveBeenCalledTimes(2);

    await userEvent.click(
      screen.getByRole('button', { name: /discard my edits and load the latest/i })
    );
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(field(/^vat/i)).toHaveValue('5');
  });

  it('after a 409 stays blocked from saving even while the refetch is still pending', async () => {
    service.update.mockRejectedValue(
      new ApiError('stale', 409, 'Conflict', undefined, 'SHOPPING_CONFIG_STALE', {
        currentUpdatedAt: '2026-11-29T09:00:00.000Z',
      })
    );
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    // the refetch after the 409 never answers: config still equals the version we based on
    service.get.mockReturnValue(new Promise(() => undefined));
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(await screen.findByText(/changed while you were editing/i)).toBeInTheDocument();
    expect(save()).toBeDisabled(); // the rejected token must not be sent again
    expect(field(/delivery fee/i)).toHaveValue('2000'); // nothing lost
    expect(service.update).toHaveBeenCalledTimes(1);

    // "Load the latest" while the newer version has not arrived asks for it again and stays blocked
    const before = service.get.mock.calls.length;
    await userEvent.click(
      screen.getByRole('button', { name: /discard my edits and load the latest/i })
    );
    await waitFor(() => expect(service.get.mock.calls.length).toBeGreaterThan(before));
    expect(save()).toBeDisabled();
    expect(field(/delivery fee/i)).toHaveValue('2000');
  });

  it('Reset after a 409 does not re-enable Save with the rejected token; the newer version, once it lands, does', async () => {
    service.update.mockRejectedValue(
      new ApiError('stale', 409, 'Conflict', undefined, 'SHOPPING_CONFIG_STALE', {
        currentUpdatedAt: '2026-11-29T09:00:00.000Z',
      })
    );
    const { client } = renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    service.get.mockReturnValue(new Promise(() => undefined)); // the refetch never answers
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));
    await screen.findByText(/changed while you were editing/i);

    await userEvent.click(screen.getByRole('button', { name: /reset/i }));
    await setValue(/delivery fee/i, '1800');
    expect(save()).toBeDisabled(); // base is still the version the server rejected

    // the newer version finally arrives: the clean/followed form is usable again
    await userEvent.click(screen.getByRole('button', { name: /reset/i }));
    await externalUpdate(client, { vatPercent: 5 });
    await waitFor(() => expect(field(/^vat/i)).toHaveValue('5'));
    await setValue(/delivery fee/i, '1800');
    expect(save()).toBeEnabled();
  });

  it('keeps the unsaved draft when a background refresh fails, with an inline retry', async () => {
    const { client } = renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    service.get.mockRejectedValue(new ApiError('Boom', 500));
    await act(async () => {
      await client.invalidateQueries();
    });

    expect(await screen.findByText('Boom')).toBeInTheDocument();
    expect(field(/delivery fee/i)).toHaveValue('2000'); // the form was not unmounted
    service.get.mockResolvedValue(config);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.queryByText('Boom')).not.toBeInTheDocument());
    expect(field(/delivery fee/i)).toHaveValue('2000');
  });

  it('after saving, shows what the server stored and is clean again', async () => {
    service.update.mockResolvedValue({
      ...config,
      deliveryFee: 2000,
      updatedAt: '2026-11-28T10:00:00.000Z',
    });
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());

    expect(field(/delivery fee/i)).toHaveValue('2000');
    expect(screen.queryByText(/changed while you were editing/i)).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
    expect(screen.getByRole('button', { name: /reset/i })).toBeDisabled();
  });

  it('says the shopper accept window also affects waiting orders, only when it is changed', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);

    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByText(/still waiting to be accepted/i)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /^cancel$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await afterDialogClosed();

    await setValue(/shopper accept window/i, '45');
    await userEvent.click(save());
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/still waiting to be accepted/i)).toBeInTheDocument();
  });

  it('never opens the confirmation or sends an invalid value', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '10.5');
    expect(save()).toBeDisabled();
    await userEvent.type(field(/delivery fee/i), '{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(service.update).not.toHaveBeenCalled();
  });

  it('shows an error with retry', async () => {
    service.get.mockRejectedValueOnce(new ApiError('Boom', 500));
    renderPage();
    expect(await screen.findByText('Boom')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByLabelText(/delivery fee/i)).toBeInTheDocument();
  });

  it('shows Admins only on 403', async () => {
    service.get.mockRejectedValue(new ApiError('Forbidden', 403));
    renderPage();
    expect(await screen.findByText('Admins only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save changes/i })).not.toBeInTheDocument();
  });
});
