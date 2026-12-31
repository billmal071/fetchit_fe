import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProfilePage from '../profile/page';

jest.mock('next/navigation', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() } }));

const CATEGORY = { id: '11111111-1111-4111-8111-111111111111', name: 'Plumbing', slug: 'plumbing' };

// Shape returned by GET /handyman/profile (see handyman-profile.repository.ts detailsInclude).
const PROFILE = {
  id: 'hp-1',
  userId: 'u-1',
  verificationStatus: 'VERIFIED',
  bio: 'Experienced plumber with years of work',
  location: 'Lagos',
  latitude: 6.5,
  longitude: 3.3,
  hourlyRate: '5000.00',
  yearsOfExperience: 5,
  get categories() {
    // Ids are derived from the embedded category (toServiceCategories), so the
    // join row and its category carry the same id, as the API returns them.
    return [
      {
        handymanProfileId: 'hp-1',
        categoryId: profileCategoryId,
        category: { ...CATEGORY, id: profileCategoryId },
      },
    ];
  },
  user: { id: 'u-1', username: 'Bola', email: 'b@x.com' },
};

const originalFetch = global.fetch;
let patchBodies: unknown[] = [];
let profileCategoryId = CATEGORY.id;

beforeEach(() => {
  patchBodies = [];
  profileCategoryId = CATEGORY.id;
  jest.clearAllMocks();
  localStorage.setItem('accessToken', 'test-access');
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    let data: unknown = {};
    if (url.includes('/service-categories')) data = [CATEGORY];
    else if (url.includes('/handyman/dashboard')) data = { profile: PROFILE };
    else if (url.includes('/handyman/profile')) {
      if (method === 'PATCH') patchBodies.push(JSON.parse(String(init?.body)));
      data = PROFILE;
    }
    const body = { success: true, data };
    return { ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body } as Response;
  }) as unknown as typeof fetch;
});

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ProfilePage />, { wrapper });
}

describe('handyman profile page with real API shape', () => {
  it('saves a profile that already has a category (valid uuids sent to PATCH)', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /edit profile/i }));
    const group = screen.getByRole('group', { name: 'Service Categories' });
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).not.toHaveAttribute('aria-describedby');
    await user.click(screen.getByRole('button', { name: /complete profile/i }));

    await waitFor(() => expect(patchBodies).toHaveLength(1));
    expect(patchBodies[0]).toMatchObject({ categoryIds: [CATEGORY.id], hourlyRate: 5000 });
  });

  it('renders validation errors instead of failing silently', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /edit profile/i }));
    await user.clear(screen.getByLabelText(/professional bio/i));
    await user.type(screen.getByLabelText(/professional bio/i), 'short');
    await user.click(screen.getByRole('button', { name: /complete profile/i }));

    expect(await screen.findByText('Bio must be at least 10 characters')).toBeInTheDocument();
    expect(patchBodies).toHaveLength(0);
  });

  it('shows the onInvalid toast and a categoryIds message for a non-UUID category', async () => {
    profileCategoryId = 'not-a-uuid';
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /edit profile/i }));
    await user.click(screen.getByRole('button', { name: /complete profile/i }));

    const error = await screen.findByText('Select at least one valid category');
    const group = screen.getByRole('group', { name: 'Service Categories' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('aria-describedby', error.id);
    expect(group).toHaveAttribute('aria-errormessage', error.id);
    expect(group).toHaveAccessibleDescription('Select at least one valid category');
    expect(toast.error).toHaveBeenCalledWith('Please fix the highlighted fields');
    expect(patchBodies).toHaveLength(0);
  });

  it('lets a handyman with no profile yet (404) complete it for the first time', async () => {
    const user = userEvent.setup();
    const posted: string[] = [];
    const apiFetch = global.fetch;
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === 'POST') posted.push(url);
      else if (url.includes('/handyman/profile')) {
        const body = { success: false, statusCode: 404, message: 'Handyman profile not found' };
        return { ok: false, status: 404, text: async () => JSON.stringify(body), json: async () => body } as Response;
      }
      return apiFetch(input, init);
    }) as unknown as typeof fetch;
    renderPage();

    await user.click(await screen.findByRole('button', { name: /edit profile/i }));
    await user.type(screen.getByLabelText('Professional Bio'), 'Plumber with years of work');
    await user.type(screen.getByLabelText('Location'), 'Lagos');
    await user.click(screen.getByText(CATEGORY.name));
    await user.click(screen.getByRole('button', { name: /complete profile/i }));

    await waitFor(() =>
      expect(posted).toEqual([expect.stringContaining('/handyman/profile/complete')])
    );
  });
});
