/** Everything here is real except `fetch`, so a wrong path, verb, query or body fails. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { adminConsoleService as api } from '@/lib/admin-console';
import UserPage from '../users/[userId]/page';

const ID = '3f2b8c1e-5a4d-4e6f-8a7b-9c0d1e2f3a4b';

jest.mock('next/navigation', () => ({
  useParams: () => ({ userId: '3f2b8c1e-5a4d-4e6f-8a7b-9c0d1e2f3a4b' }),
}));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));

type Call = { method?: string; path: string; query: Record<string, string>; body: unknown };
const originalFetch = global.fetch;
let calls: Call[];

/** Answers by path, with `{}` for the rest. */
function serve(answers: Record<string, unknown> = {}) {
  calls = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const path = url.pathname.replace('/api/v1', '');
    calls.push({
      method: init?.method,
      path,
      query: Object.fromEntries(url.searchParams),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const response = { success: true, data: answers[path] ?? {}, meta: {} };
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => response,
      text: async () => JSON.stringify(response),
    } as Response;
  }) as unknown as typeof fetch;
}

beforeEach(() => {
  localStorage.setItem('accessToken', 'test-access');
  serve();
});
afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

describe('admin console requests', () => {
  it.each<[string, () => Promise<unknown>, string, string, unknown]>([
    ['user', () => api.user(ID), 'GET', `/admin/users/${ID}`, undefined],
    [
      'suspendUser',
      () => api.suspendUser(ID, 'No-show'),
      'PATCH',
      `/admin/users/${ID}/suspend`,
      { reason: 'No-show' },
    ],
    ['reactivateUser', () => api.reactivateUser(ID), 'PATCH', `/admin/users/${ID}/reactivate`, {}],
    [
      'changeUserRole',
      () => api.changeUserRole(ID, 'HANDYMAN'),
      'PATCH',
      `/admin/users/${ID}/role`,
      { role: 'HANDYMAN' },
    ],
    [
      'closeUser',
      () => api.closeUser(ID, 'Asked to'),
      'PATCH',
      `/admin/users/${ID}/close`,
      { reason: 'Asked to' },
    ],
    ['restoreUser', () => api.restoreUser(ID), 'PATCH', `/admin/users/${ID}/restore`, {}],
    [
      'addTeamMember',
      () => api.addTeamMember('a@x.com', 'VIEWER'),
      'POST',
      '/admin/team',
      { email: 'a@x.com', adminRole: 'VIEWER' },
    ],
    [
      'changeTeamRole',
      () => api.changeTeamRole(ID, 'SUPPORT'),
      'PATCH',
      `/admin/team/${ID}/role`,
      { adminRole: 'SUPPORT' },
    ],
    ['removeTeamMember', () => api.removeTeamMember(ID), 'DELETE', `/admin/team/${ID}`, undefined],
    ['job', () => api.job(ID), 'GET', `/admin/jobs/${ID}`, undefined],
    [
      'cancelJob',
      () => api.cancelJob(ID, 'Unsafe'),
      'PATCH',
      `/admin/jobs/${ID}/cancel`,
      { reason: 'Unsafe' },
    ],
    [
      'shoppingRequest',
      () => api.shoppingRequest(ID),
      'GET',
      `/admin/shopping-requests/${ID}`,
      undefined,
    ],
    [
      'shoppingOrder',
      () => api.shoppingOrder(ID),
      'GET',
      `/admin/shopping-orders/${ID}`,
      undefined,
    ],
    [
      'createCatalogueItem',
      () => api.createCatalogueItem('markets', { name: 'Makola' }),
      'POST',
      '/admin/catalogue/markets',
      { name: 'Makola' },
    ],
    [
      'updateCatalogueItem',
      () => api.updateCatalogueItem('markets', ID, { isActive: false }),
      'PATCH',
      `/admin/catalogue/markets/${ID}`,
      { isActive: false },
    ],
  ])('%s', async (_name, send, method, path, body) => {
    await send();
    expect(calls).toEqual([{ method, path, query: {}, body }]);
  });

  it('puts only the filters in use in the query string', async () => {
    await api.users({ q: 'bola & co', role: '', status: undefined, page: 2, limit: 20 });
    expect(calls).toEqual([
      {
        method: 'GET',
        path: '/admin/users',
        query: { q: 'bola & co', page: '2', limit: '20' },
        body: undefined,
      },
    ]);
  });

  it.each(['..', '../../users/me', `${ID}/close`, 'u1', ''])(
    'sends nothing for an id of "%s"',
    async (id) => {
      for (const send of [
        () => api.user(id),
        () => api.closeUser(id, 'x'),
        () => api.removeTeamMember(id),
        () => api.job(id),
        () => api.shoppingOrder(id),
        () => api.updateCatalogueItem('markets', id, {}),
      ]) {
        await expect(send()).rejects.toMatchObject({ statusCode: 404 });
      }
      expect(calls).toEqual([]);
    }
  );
});

it('asks the activity log only for what admins did to the user', async () => {
  serve({
    '/admin/access': { id: 'me', adminRole: 'SUPPORT', permissions: ['users.view', 'audit.view'] },
    [`/admin/users/${ID}`]: {
      id: ID,
      username: 'Bola',
      email: 'bola@x.com',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
      provider: 'LOCAL',
      createdAt: '2026-12-01T00:00:00Z',
      _count: { customerServiceRequests: 0, shoppingRequests: 0, shopperOrdersAsCustomer: 0 },
      openWork: 0,
    },
    '/admin/audit-logs': [],
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UserPage />
    </QueryClientProvider>
  );
  expect(await screen.findByText('No admin has changed this account.')).toBeInTheDocument();
  expect(calls.find(({ path }) => path === '/admin/audit-logs')?.query).toEqual({
    q: ID,
    actor: 'ADMIN',
    limit: '10',
  });
});
