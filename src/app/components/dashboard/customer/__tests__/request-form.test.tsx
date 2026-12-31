import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RequestForm } from '../request-form';
import type { CustomerServiceRequest } from '@/types/customer';

// Shape of GET /service-categories as the hosted API returned it on 2026-10-14.
const CATEGORIES = {
  success: true,
  message: 'Success',
  data: [
    { id: '76312793-435f-4e64-b262-8057aad4e243', name: 'AC/HVAC', slug: 'ac-hvac', isActive: true },
    { id: '8f6a1c2e-1111-4a5b-9c3d-000000000001', name: 'Plumbing', slug: 'plumbing', isActive: true },
    { id: '8f6a1c2e-1111-4a5b-9c3d-000000000002', name: 'Retired', slug: 'retired', isActive: false },
  ],
  timestamp: '2026-10-14T17:00:00.000Z',
};

function renderForm(onSubmit: () => void = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RequestForm submitLabel="Post job" onSubmit={onSubmit} />
    </QueryClientProvider>
  );
}

function mockFetch(response: { ok: boolean; status: number; body: unknown }) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: response.ok,
    status: response.status,
    json: async () => response.body,
    text: async () => JSON.stringify(response.body),
  }) as unknown as typeof fetch;
}

describe('RequestForm categories', () => {
  it('lists the active categories the API returns', async () => {
    mockFetch({ ok: true, status: 200, body: CATEGORIES });
    renderForm();

    await waitFor(() => expect(screen.getByRole('option', { name: 'Plumbing' })).toBeInTheDocument());
    expect(screen.getByRole('option', { name: 'AC/HVAC' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Retired' })).not.toBeInTheDocument();
  });

  it('explains a failed category load instead of showing an empty list', async () => {
    mockFetch({
      ok: false,
      status: 500,
      body: { success: false, message: 'Internal server error', statusCode: 500 },
    });
    renderForm();

    expect(await screen.findByText(/couldn’t load the list of services/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('RequestForm location', () => {
  it('won’t post a new job until its location is pinned', async () => {
    mockFetch({ ok: true, status: 200, body: CATEGORIES });
    const onSubmit = jest.fn();
    renderForm(onSubmit);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Plumbing' })).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Type of work'), {
      target: { value: CATEGORIES.data[1].id },
    });
    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Fix leaking sink' } });
    fireEvent.change(screen.getByLabelText('What needs doing?'), {
      target: { value: 'The kitchen sink drips constantly under the basin.' },
    });
    fireEvent.change(screen.getByLabelText('Address or area'), {
      target: { value: '12 Admiralty Way, Lekki' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post job' }));

    expect(await screen.findByText(/pin the job’s location/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('RequestForm editing', () => {
  const job = (categoryId: string) =>
    ({
      id: 'r1',
      categoryId,
      category: { id: categoryId, name: 'Plumbing', slug: 'plumbing' },
      title: 'Fix leaking sink',
      description: 'The kitchen sink drips constantly under the basin.',
      location: '12 Admiralty Way, Lekki',
    }) as unknown as CustomerServiceRequest;

  it.each([
    ['listed', CATEGORIES.data[1].id],
    ['no longer listed', 'gone-category'],
  ])('keeps a %s category selected once the list loads', async (_, categoryId) => {
    mockFetch({ ok: true, status: 200, body: CATEGORIES });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <RequestForm initial={job(categoryId)} submitLabel="Save" onSubmit={() => {}} />
      </QueryClientProvider>
    );

    await screen.findByRole('option', { name: 'AC/HVAC' });
    expect(screen.getByLabelText('Type of work')).toHaveValue(categoryId);
  });
});
