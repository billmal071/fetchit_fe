import { fireEvent, render, screen } from '@testing-library/react';
import ErrorBoundary from './error';

describe('app error boundary', () => {
  it('renders an alert and calls reset when retrying', () => {
    const reset = jest.fn();
    render(<ErrorBoundary error={new Error('boom')} reset={reset} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
