import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { shoppingService } from '@/lib/shopping';
import Page from '../page';

let search = '';
jest.mock('next/navigation', () => ({
  usePathname: () => '/customer/shopping-requests',
  useSearchParams: () => new URLSearchParams(search),
}));
// The URL state, kept in memory.
jest.mock('nuqs', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react');
  const parser = { withDefault: (value: unknown) => value };
  return {
    parseAsString: parser,
    parseAsInteger: parser,
    useQueryState: (_key: string, initial: unknown) => {
      const [value, setValue] = useState(initial);
      return [value, (next: unknown) => setValue(next ?? initial)];
    },
  };
});
jest.mock('@/lib/shopping');
const service = jest.mocked(shoppingService);

const list = (id: string, item: string) => ({
  id,
  reference: `SR-${id}`,
  status: 'OPEN',
  shoppingLocation: { id: 'm1', name: 'Mile 12 Market' },
  items: [{ name: item }],
  itemCount: 3,
  offerCount: 1,
  estimatedGoodsBudget: 9000,
  createdAt: '2026-12-16T10:00:00Z',
});

function show(total: number, totalPages: number) {
  service.list.mockResolvedValue({
    data: [list('1', 'Tomatoes'), list('2', 'Rice')],
    meta: { page: 1, limit: 10, total, totalPages },
  } as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>
  );
}

it('pages and filters, going back to page 1 on a new filter', async () => {
  search = '';
  show(12, 2);
  expect(await screen.findByRole('link', { name: /Tomatoes \+ 2 more/ })).toHaveAttribute(
    'href',
    '/customer/shopping-requests/1'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() =>
    expect(service.list).toHaveBeenLastCalledWith({ status: undefined, page: 2, limit: 10 })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Expired' }));
  await waitFor(() =>
    expect(service.list).toHaveBeenLastCalledWith({ status: 'EXPIRED', page: 1, limit: 10 })
  );
});

it('searches item names and says when only part of the list was searched', async () => {
  search = 'q=rice';
  show(140, 2);
  expect(await screen.findByRole('link', { name: /Rice/ })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Tomatoes/ })).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Results for “rice” in the first 100 of 140'
  );
  expect(screen.getByRole('link', { name: 'Clear search' })).toHaveAttribute(
    'href',
    '/customer/shopping-requests'
  );
});
