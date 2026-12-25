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
    // The reason was written for a version that is gone: say so and close the dialog.
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/changed since you opened it/i))
    );
    await waitFor(() => expect(screen.queryByText('Reject verification')).not.toBeInTheDocument());
  });

  const openDecisionReject = async () => {
    // The last "Reject" is the decision card's; earlier ones belong to document rows.
    const rejectButtons = screen.getAllByRole('button', { name: 'Reject' });
    await userEvent.click(rejectButtons[rejectButtons.length - 1]);
    return screen.findByLabelText('Reason');
  };

  it('drops a cancelled reject reason when the dialog reopens on a newer version', async () => {
    service.rejectHandyman.mockResolvedValue(profile(V2));
    const client = renderPage();
    await screen.findByRole('button', { name: 'Approve handyman' });
    await userEvent.type(await openDecisionReject(), 'blurry');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    service.getHandymanForReview.mockResolvedValue(profile(V2));
    await client.invalidateQueries();
    await waitFor(() => expect(service.getHandymanForReview).toHaveBeenCalledTimes(2));

    const reasonField = await openDecisionReject();
    expect(reasonField).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Reject handyman' })).toBeDisabled();
    await userEvent.type(reasonField, 'expired id');
    await userEvent.click(screen.getByRole('button', { name: 'Reject handyman' }));
    await waitFor(() =>
      expect(service.rejectHandyman).toHaveBeenCalledWith('p1', {
        reason: 'expired id',
        reviewedUpdatedAt: V2,
      })
    );
  });

  it('keeps a cancelled reject reason while the version is unchanged', async () => {
    renderPage();
    await screen.findByRole('button', { name: 'Approve handyman' });
    await userEvent.type(await openDecisionReject(), 'blurry');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await openDecisionReject()).toHaveValue('blurry');
  });

  it('drops a cancelled document reject reason when the dialog reopens on a newer version', async () => {
    const client = renderPage();
    await screen.findByRole('button', { name: 'Approve handyman' });
    await userEvent.click(screen.getAllByRole('button', { name: 'Reject' })[0]);
    await userEvent.type(await screen.findByLabelText('Reason'), 'blurry');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    service.getHandymanForReview.mockResolvedValue(profile(V2));
    await client.invalidateQueries();
    await waitFor(() => expect(service.getHandymanForReview).toHaveBeenCalledTimes(2));

    await userEvent.click(screen.getAllByRole('button', { name: 'Reject' })[0]);
    expect(await screen.findByLabelText('Reason')).toHaveValue('');
  });

  it('sends the version a document review produced on the next decision', async () => {
    let finishReload!: (value: AdminHandymanProfile) => void;
    service.reviewDocument.mockImplementation(async () => {
      // The review bumps the profile version; the reload that follows is slow to return it.
      service.getHandymanForReview.mockImplementation(
        () => new Promise((resolveReload) => (finishReload = resolveReload))
      );
      return {} as never;
    });
    service.approveHandyman.mockResolvedValue(profile(V2));
    renderPage();
    const buttons = await screen.findAllByRole('button', { name: /^Approve$/ });
    await userEvent.click(buttons[0]);
    await waitFor(() => expect(service.getHandymanForReview).toHaveBeenCalledTimes(2));

    // An admin who decides straight away, before the reload lands, must not send the old version.
    await userEvent.click(screen.getByRole('button', { name: 'Approve handyman' }));
    const earlyConfirm = screen.queryByRole('button', { name: 'Approve' });
    if (earlyConfirm) await userEvent.click(earlyConfirm);
    // The review is not reported as done until the version it produced is on screen.
    expect(toast.success).not.toHaveBeenCalledWith('Document approved.');
    expect(service.approveHandyman).not.toHaveBeenCalled();

    finishReload(profile(V2));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Document approved.'));
    await userEvent.click(screen.getByRole('button', { name: 'Approve handyman' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(service.approveHandyman).toHaveBeenCalledWith('p1', { reviewedUpdatedAt: V2 })
    );
    expect(service.approveHandyman).toHaveBeenCalledTimes(1);
  });

  it('disables both final-decision triggers until a document review and its reload finish', async () => {
    let finishReview!: () => void;
    let finishReload!: (value: AdminHandymanProfile) => void;
    service.reviewDocument.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishReview = () => {
            // The review bumps the profile version; hold the reload that follows.
            service.getHandymanForReview.mockImplementation(
              () => new Promise((resolveReload) => (finishReload = resolveReload))
            );
            resolve({} as never);
          };
        })
    );
    renderPage();
    const decisionTriggers = () => {
      const rejectButtons = screen.getAllByRole('button', { name: 'Reject' });
      return [
        rejectButtons[rejectButtons.length - 1],
        screen.getByRole('button', { name: 'Approve handyman' }),
      ];
    };
    await screen.findByRole('button', { name: 'Approve handyman' });
    decisionTriggers().forEach((trigger) => expect(trigger).toBeEnabled());

    await userEvent.click(screen.getAllByRole('button', { name: /^Approve$/ })[0]);
    await waitFor(() => expect(service.reviewDocument).toHaveBeenCalledTimes(1));
    await waitFor(() => decisionTriggers().forEach((trigger) => expect(trigger).toBeDisabled()));

    // The review itself is done, but the profile reload is still in flight.
    finishReview();
    await waitFor(() => expect(service.getHandymanForReview).toHaveBeenCalledTimes(2));
    decisionTriggers().forEach((trigger) => expect(trigger).toBeDisabled());
    // A click during the reload must not open a dialog bound to the old version.
    await userEvent.click(decisionTriggers()[1]);
    expect(screen.queryByText('Approve this handyman?')).not.toBeInTheDocument();

    finishReload(profile(V2));
    await waitFor(() => decisionTriggers().forEach((trigger) => expect(trigger).toBeEnabled()));
  });
});
