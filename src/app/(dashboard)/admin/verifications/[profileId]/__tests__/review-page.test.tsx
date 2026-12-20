import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';
import { adminService } from '@/lib/admin';
import type { AdminHandymanProfile } from '@/types/admin';
import AdminHandymanReviewPage from '../page';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() } }));
jest.mock('next/navigation', () => ({
  useParams: () => ({ profileId: 'p1' }),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('@/lib/admin', () => ({
  adminService: {
    getHandymanForReview: jest.fn(),
    approveHandyman: jest.fn(),
    rejectHandyman: jest.fn(),
    reviewDocument: jest.fn(),
  },
}));

const service = adminService as jest.Mocked<typeof adminService>;
const V1 = '2026-11-20T10:00:00.000Z';
const V2 = '2026-11-21T10:00:00.000Z';

const profile = (updatedAt: string): AdminHandymanProfile =>
  ({
    id: 'p1',
    verificationStatus: 'DOCUMENTS_SUBMITTED',
    updatedAt,
    createdAt: V1,
    user: { username: 'ada', email: 'a@b.c' },
    documents: [
      { id: 'd1', type: 'GOVERNMENT_ID', status: 'PENDING', fileUrl: 'https://x/id.pdf', fileName: 'id.pdf' },
    ],
    categories: [],
  }) as unknown as AdminHandymanProfile;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AdminHandymanReviewPage />
    </QueryClientProvider>
  );
  return client;
}

describe('admin handyman review page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.getHandymanForReview.mockResolvedValue(profile(V1));
  });

  it('approves with the loaded updatedAt', async () => {
    service.approveHandyman.mockResolvedValue(profile(V2));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Approve handyman' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(service.approveHandyman).toHaveBeenCalledWith('p1', { reviewedUpdatedAt: V1 })
    );
  });

  it('reviews a document with the loaded updatedAt', async () => {
    service.reviewDocument.mockResolvedValue({} as never);
    renderPage();
    const buttons = await screen.findAllByRole('button', { name: /^Approve$/ });
    await userEvent.click(buttons[0]);
    await waitFor(() =>
      expect(service.reviewDocument).toHaveBeenCalledWith('p1', 'd1', {
        status: 'APPROVED',
        rejectionReason: undefined,
        reviewedUpdatedAt: V1,
      })
    );
  });

  it('on 409 shows the changed message and refetches the current version', async () => {
    service.approveHandyman.mockRejectedValue(new ApiError('Conflict', 409));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Approve handyman' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/changed since you opened it/i))
    );
    await waitFor(() => expect(service.getHandymanForReview.mock.calls.length).toBeGreaterThan(1));
  });

  it('sends the version from when the reject dialog opened, not a newer refetched one', async () => {
    service.rejectHandyman.mockRejectedValue(new ApiError('Conflict', 409));
    const client = renderPage();
    await screen.findByRole('button', { name: 'Approve handyman' });
    // The last "Reject" is the decision card's; earlier ones belong to document rows.
    const rejectButtons = screen.getAllByRole('button', { name: 'Reject' });
    await userEvent.click(rejectButtons[rejectButtons.length - 1]);
    await userEvent.type(await screen.findByLabelText('Reason'), 'blurry');
    service.getHandymanForReview.mockResolvedValue(profile(V2));
    await client.invalidateQueries();
    await userEvent.click(await screen.findByRole('button', { name: 'Reject handyman' }));
    await waitFor(() =>
      expect(service.rejectHandyman).toHaveBeenCalledWith('p1', { reason: 'blurry', reviewedUpdatedAt: V1 })
    );
  });
});
