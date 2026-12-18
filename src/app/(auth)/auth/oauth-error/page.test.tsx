import { render, screen } from '@testing-library/react';
import OAuthErrorPage from './page';

let search = '';
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(search),
}));

describe('OAuth error page', () => {
  it.each([
    ['account_exists', /already exists/i],
    ['account_suspended', /not active/i],
    ['oauth_failed', /Google sign-in failed/i],
  ])('shows the message for %s', (code, text) => {
    search = `error=${code}`;
    render(<OAuthErrorPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });

  it('falls back to the generic message for unknown or missing codes', () => {
    search = 'error=something_else';
    const { unmount } = render(<OAuthErrorPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Google sign-in failed/i);
    unmount();

    search = '';
    render(<OAuthErrorPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Google sign-in failed/i);
  });

  it('links back to login', () => {
    search = '';
    render(<OAuthErrorPage />);
    expect(screen.getByRole('link', { name: /back to login/i })).toHaveAttribute('href', '/login');
  });
});
