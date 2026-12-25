import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProfilePage from '../profile/page';

jest.mock('next/navigation', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() } }));

const PLUMBING = { id: '11111111-1111-4111-8111-111111111111', name: 'Plumbing', slug: 'plumbing' };
const PAINTING = { id: '22222222-2222-4222-8222-222222222222', name: 'Painting', slug: 'painting' };

const profileFor = (n: 'A' | 'B') => ({
  id: `hp-${n}`,
  userId: `u-${n}`,
  verificationStatus: 'VERIFIED',
  bio: `Bio of account ${n} with enough length`,
  location: `City ${n}`,
  latitude: 6.5,
  longitude: 3.3,
  hourlyRate: n === 'A' ? '5000.00' : '7000.00',
  yearsOfExperience: 5,
  categories: [{ handymanProfileId: `hp-${n}`, categoryId: (n === 'A' ? PLUMBING : PAINTING).id, category: n === 'A' ? PLUMBING : PAINTING }],
  user: { id: `u-${n}`, username: `user${n}`, email: `${n}@x.com` },
});

const originalFetch = global.fetch;
let account: 'A' | 'B' = 'A';
let patchBodies: unknown[] = [];

beforeEach(() => {
  account = 'A';
  patchBodies = [];
  localStorage.setItem('accessToken', 'test-access');
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const owner = account;
    if (method === 'PATCH') patchBodies.push(JSON.parse(String(init?.body)));
    let data: unknown = {};
    if (url.includes('/service-categories')) data = [PLUMBING, PAINTING];
    else if (url.includes('/handyman/dashboard')) data = { profile: profileFor(owner) };
    else if (url.includes('/handyman/profile')) data = profileFor(owner);
    const body = { success: true, data };
    return { ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body } as Response;
  }) as unknown as typeof fetch;
});

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

// Sign-out/sign-in clears the query cache (useSessionCache) and remounts the
// dashboard. The editor must then be seeded from the new account's profile
// (categories normalised from its own join rows), never from the previous
// account's draft. Late cache writes from an outgoing account's save live in
// useUpdateProfile/useCompleteProfile and are covered by the cache-ownership
// guard in use-handyman.ts, not by this page.
it('seeds and saves the signed-in account after an account switch, not the previous draft', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const user = userEvent.setup();

  // A edits bio and categories but does not save.
  const a = render(<ProfilePage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /edit profile/i }));
  await user.clear(screen.getByLabelText(/professional bio/i));
  await user.type(screen.getByLabelText(/professional bio/i), 'Unsaved draft from account A');
  await user.click(screen.getByText('Painting'));

  // Sign-out, then B signs in.
  a.unmount();
  client.clear();
  account = 'B';
  render(<ProfilePage />, { wrapper });
  await user.click(await screen.findByRole('button', { name: /edit profile/i }));
  expect(screen.getByLabelText(/professional bio/i)).toHaveValue('Bio of account B with enough length');

  await user.click(screen.getByRole('button', { name: /complete profile/i }));
  await waitFor(() => expect(patchBodies).toHaveLength(1));
  expect(patchBodies[0]).toMatchObject({
    bio: 'Bio of account B with enough length',
    location: 'City B',
    hourlyRate: 7000,
    categoryIds: [PAINTING.id],
  });
});
