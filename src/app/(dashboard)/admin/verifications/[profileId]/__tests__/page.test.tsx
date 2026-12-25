import { fireEvent, render, screen } from '@testing-library/react';
import AdminLayout from '../../../layout';
import AdminHandymanReviewPage from '../page';

const replace = jest.fn();
const refetch = jest.fn();
let userQuery: Record<string, unknown>;

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => ({ removeQueries: jest.fn() }),
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: jest.fn() }),
  useParams: () => ({ profileId: 'p1' }),
}));
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => userQuery }));
jest.mock('@/app/components/dashboard/admin/sidebar', () => ({ AdminSidebar: () => <nav /> }));
jest.mock('@/app/components/dashboard/handymen/top-nav', () => ({ TopNav: () => <header /> }));

const profile = {
  id: 'p1',
  verificationStatus: 'DOCUMENTS_SUBMITTED',
  user: { username: 'Ada', email: 'ada@example.com' },
  categories: [],
  documents: [
    {
      id: 'd1',
      type: 'GOVERNMENT_ID',
      status: 'PENDING',
      fileUrl: 'https://files.test/id.pdf',
      fileName: 'id.pdf',
    },
    {
      id: 'd2',
      type: 'SELFIE',
      status: 'PENDING',
      fileUrl: 'https://files.test/selfie.pdf',
      fileName: 'selfie.pdf',
    },
    {
      id: 'd3',
      type: 'PROOF_OF_ADDRESS',
      status: 'PENDING',
      fileUrl: 'https://files.test/address.pdf',
      fileName: 'address.pdf',
    },
  ],
};
const mutation = { mutateAsync: jest.fn(), isPending: false };
jest.mock('@/hooks/use-admin', () => ({
  ...jest.requireActual('@/hooks/use-admin'),
  useHandymanForReview: () => ({
    data: profile,
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }),
  useApproveHandyman: () => mutation,
  useRejectHandyman: () => mutation,
  useReviewDocument: () => mutation,
}));

const admin = { id: '1', role: 'ADMIN' };
const ui = () => (
  <AdminLayout>
    <AdminHandymanReviewPage />
  </AdminLayout>
);
const ok = () => ({ data: admin, fetchStatus: 'idle', isError: false, error: null, refetch });
const docLinks = () =>
  screen
    .queryAllByRole('link')
    .filter((link) => link.getAttribute('href')?.startsWith('https://files.test/'));

beforeEach(() => {
  replace.mockClear();
  refetch.mockClear();
});

describe('Admin handyman review documents and the role check', () => {
  it('offers every KYC document link once the role check succeeds', () => {
    userQuery = ok();
    render(ui());
    // A thumbnail and a file link per document.
    expect(docLinks()).toHaveLength(6);
  });

  it('hides the applicant and the document links when a role re-check fails, and restores them on success', () => {
    userQuery = ok();
    const { rerender } = render(ui());
    expect(docLinks()).toHaveLength(6);
    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.getByText(/ada@example\.com/)).toBeInTheDocument();

    // Transient failure: the shell stays; the applicant's details and the
    // documents do not.
    userQuery = { ...ok(), isError: true, error: { statusCode: 503 } };
    rerender(ui());
    expect(screen.queryByText('Ada')).not.toBeInTheDocument();
    expect(screen.queryByText(/ada@example\.com/)).not.toBeInTheDocument();
    expect(docLinks()).toHaveLength(0);
    expect(screen.queryByText('id.pdf')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn't verify your access/i);
    expect(replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);

    // Retry in flight: still hidden.
    userQuery = { ...ok(), isError: true, error: { statusCode: 503 }, fetchStatus: 'fetching' };
    rerender(ui());
    expect(screen.queryByText('Ada')).not.toBeInTheDocument();
    expect(docLinks()).toHaveLength(0);

    userQuery = ok();
    rerender(ui());
    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.getByText(/ada@example\.com/)).toBeInTheDocument();
    expect(docLinks()).toHaveLength(6);
  });

  it('hides the document links while a re-check is pending', () => {
    userQuery = ok();
    const { rerender } = render(ui());
    userQuery = { ...ok(), fetchStatus: 'fetching' };
    rerender(ui());
    expect(docLinks()).toHaveLength(0);
    expect(screen.getAllByText('Re-verifying access…')).toHaveLength(3);
  });

  it('keeps document links unusable when rendered outside the admin shell', () => {
    render(<AdminHandymanReviewPage />);
    expect(docLinks()).toHaveLength(0);
  });
});
