import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { AccountCard } from './account-card';

const mutateAsync = jest.fn();
let mockSavedPhone = '';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-user', () => ({
  useCurrentUser: () => ({
    data: { username: 'bola', email: 'b@x.com', phone: mockSavedPhone },
    isLoading: false,
    isError: false,
  }),
  useUpdateCurrentUser: () => ({ mutateAsync, isPending: false }),
}));

async function save(phone: string) {
  const user = userEvent.setup();
  render(<AccountCard />);
  await user.click(screen.getByRole('button', { name: /edit/i }));
  const input = screen.getByLabelText('Phone');
  await user.clear(input);
  if (phone) await user.type(input, phone);
  await user.click(screen.getByRole('button', { name: /save changes/i }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSavedPhone = '';
  mutateAsync.mockResolvedValue({});
});

describe('AccountCard phone handling', () => {
  it('omits phone when empty', async () => {
    await save('');
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ username: 'bola' }));
  });

  it('normalises a local Nigerian number', async () => {
    await save('08012345678');
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({ username: 'bola', phone: '+2348012345678' })
    );
  });

  it('blocks an invalid number client-side', async () => {
    await save('abc');
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/valid phone/i));
  });

  it.each(['', ' - ( ) '])(
    'blocks clearing a saved phone (%p) with a field error instead of a no-op save',
    async (value) => {
      mockSavedPhone = '+2348012345678';
      await save(value);
      const error = await screen.findByText("Phone number can't be removed; enter a valid number");
      const input = screen.getByLabelText('Phone');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-describedby', error.id);
      expect(mutateAsync).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
    }
  );
});
