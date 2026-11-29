import { render, screen } from '@testing-library/react';
import { ApiError } from '@/lib/api-client';
import { QueryState } from './query-state';

describe('QueryState feature-disabled', () => {
  it('shows the friendly notice (no retry) for 404 FEATURE_DISABLED', () => {
    const error = new ApiError(
      'This feature is not available yet',
      404,
      'Not Found',
      '/p',
      'FEATURE_DISABLED'
    );
    render(
      <QueryState isLoading={false} isError error={error} onRetry={() => {}}>
        child
      </QueryState>
    );
    expect(screen.getByRole('status')).toHaveTextContent('This feature is not available yet');
    expect(screen.queryByText(/isn’t available on the API/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
  });

  it('keeps the generic 404 copy for other 404s', () => {
    const error = new ApiError('nope', 404, 'Not Found', '/p', 'NOT_FOUND');
    render(
      <QueryState isLoading={false} isError error={error}>
        child
      </QueryState>
    );
    expect(screen.getByText(/isn’t available on the API yet/i)).toBeInTheDocument();
  });
});
