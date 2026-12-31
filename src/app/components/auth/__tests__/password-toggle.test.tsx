import { fireEvent, render, screen } from '@testing-library/react';
import LoginPage from '../login';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/app/components/auth/google_signin', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-user', () => ({ useSessionCache: () => ({}) }));

describe('login form', () => {
  it('names the password show/hide button for what it will do', () => {
    render(<LoginPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();
  });

  it('uses a placeholder address nobody owns', () => {
    render(<LoginPage />);
    expect(screen.getByLabelText('Email Address')).toHaveAttribute('placeholder', 'you@example.com');
  });
});
