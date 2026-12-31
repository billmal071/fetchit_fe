import { render, screen, waitFor } from '@testing-library/react';
import ShopperOnboardingPage from '@/app/(dashboard)/shopper/onboarding/page';
import PersonalDetailsPage from '@/app/onboarding/personal-details/page';

let mockUserQuery: { data?: { id: string; email?: string }; isPending: boolean; isError?: boolean };
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => mockUserQuery }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/hooks/use-shopper', () => ({
  useShoppingCategories: () => ({ data: [], isLoading: false }),
  useShoppingLocations: () => ({ data: [], isLoading: false }),
  useExtraServices: () => ({ data: [], isLoading: false }),
  useSubmitOnboarding: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/hooks/use-handyman', () => ({
  useServiceCategories: () => ({ data: [], isLoading: false }),
}));

const pages: Array<[string, () => React.ReactElement, string]> = [
  ['shopper', () => <ShopperOnboardingPage />, 'shopper_onboarding_draft'],
  ['handyman', () => <PersonalDetailsPage />, 'handyman_onboarding_draft'],
];

describe.each(pages)('%s onboarding page drafts', (_name, renderPage, base) => {
  beforeEach(() => localStorage.clear());

  it('shows a spinner (not nothing) while users/me loads', () => {
    mockUserQuery = { data: undefined, isPending: true };
    const { container } = render(renderPage());
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(container).not.toBeEmptyDOMElement();
  });

  it('renders the form, with no draft restored or written, when users/me fails', async () => {
    localStorage.setItem(`${base}:u1`, JSON.stringify({ step: 3 }));
    mockUserQuery = { data: undefined, isPending: false, isError: true };
    render(renderPage());
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem(`${base}:u1`)).toBe(JSON.stringify({ step: 3 }));
  });

  it('writes a per-user key and never the legacy key', async () => {
    mockUserQuery = { data: { id: 'u1', email: 'a@b.c' }, isPending: false };
    render(renderPage());
    await waitFor(() => expect(localStorage.getItem(`${base}:u1`)).not.toBeNull());
    expect(localStorage.getItem(base)).toBeNull();
  });
});

describe('shopper draft contents', () => {
  beforeEach(() => localStorage.clear());

  it('strips sensitive fields even from an older draft that contained them', async () => {
    localStorage.setItem(
      'shopper_onboarding_draft:u1',
      JSON.stringify({
        draft: { firstName: 'Ada', password: 'hunter2', idNumber: '123', accountNumber: '999' },
        step: 1,
        photoPreview: 'data:image/png;base64,AAAA',
      })
    );
    mockUserQuery = { data: { id: 'u1' }, isPending: false };
    render(<ShopperOnboardingPage />);
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    await waitFor(() => {
      const saved = localStorage.getItem('shopper_onboarding_draft:u1') as string;
      expect(JSON.parse(saved).draft.firstName).toBe('Ada');
      expect(saved).not.toMatch(/hunter2|idNumber|accountNumber|data:image|photoPreview|password/);
    });
  });
});

describe('handyman draft contents', () => {
  beforeEach(() => localStorage.clear());

  it('never restores or saves the NIN or a selfie data URL', async () => {
    localStorage.setItem(
      'handyman_onboarding_draft:u1',
      JSON.stringify({
        formData: { fullName: 'Ada', nin: '12345678901' },
        currentStep: 1,
        imagePreview: 'data:image/png;base64,AAAA',
      })
    );
    mockUserQuery = { data: { id: 'u1' }, isPending: false };
    render(<PersonalDetailsPage />);
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    await waitFor(() => {
      const saved = localStorage.getItem('handyman_onboarding_draft:u1') as string;
      expect(JSON.parse(saved).formData.fullName).toBe('Ada');
      expect(saved).not.toMatch(/12345678901|nin|data:image|imagePreview/);
    });
  });
});
