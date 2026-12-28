import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProfilePage from '../profile/page';
import { useSessionCache } from '@/hooks/use-user';
import type { User } from '@/types/auth';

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
// While set, every response waits for it: holds the next account's data back.
let gate: Promise<void> | null = null;

beforeEach(() => {
  account = 'A';
  patchBodies = [];
  gate = null;
  localStorage.setItem('accessToken', 'test-access');
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const owner = account;
    if (gate) await gate;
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

// Stands in for the sign-out control and the login form: it calls the real
// session handlers on the same QueryClient the dashboard reads from.
function SessionControls({ nextUser }: { nextUser: User }) {
  const session = useSessionCache();
  return (
    <>
      <button onClick={() => session.endSession()}>test sign out</button>
      <button onClick={() => session.startSession(nextUser)}>test sign in</button>
    </>
  );
}

// Sign-out/sign-in clears the query cache (useSessionCache) and remounts the
// dashboard. The editor must then be seeded from the new account's profile
// (categories normalised from its own join rows), never from the previous
// account's draft. Late cache writes from an outgoing account's save live in
// useUpdateProfile/useCompleteProfile and are covered by the cache-ownership
// guard in use-handyman.ts, not by this page.
//
// Each handler has to empty the cache on its own: a session can end without a
// sign-in following in this tab, and a sign-in can replace a session that was
// never signed out here. So each is also driven alone.
it.each([
  ['sign-out then sign-in', ['test sign out', 'test sign in']],
  ['sign-in over a session that was never signed out', ['test sign in']],
  ['sign-out alone', ['test sign out']],
])('seeds and saves the signed-in account after an account switch (%s), not the previous draft', async (_case, steps) => {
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

  // The session changes hands to B. The cache is emptied by the real handlers only:
  // if they stop clearing it, B is seeded from A's cached profile below.
  a.unmount();
  const controls = render(<SessionControls nextUser={profileFor('B').user as User} />, { wrapper });
  account = 'B';
  for (const step of steps) await user.click(screen.getByRole('button', { name: step }));
  controls.unmount();

  // B's dashboard mounts before any of B's data has arrived. Nothing of A's
  // may be on screen in the meantime, and there is nothing to edit yet.
  let release: () => void = () => undefined;
  gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  render(<ProfilePage />, { wrapper });
  expect(screen.queryByText(/account A/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /edit profile/i })).not.toBeInTheDocument();
  release();
  gate = null;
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
