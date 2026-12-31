import { render, screen, within } from '@testing-library/react';
import { CustomerSidebar } from '../sidebar';

jest.mock('next/navigation', () => ({ usePathname: () => '/customer' }));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-feature-flags', () => ({ useFlagValues: () => undefined }));

describe('CustomerSidebar', () => {
  it('offers a new request on the mobile bar as well as the desktop rail', () => {
    render(<CustomerSidebar />);
    const mobile = within(screen.getByRole('navigation'));
    expect(mobile.getByRole('link', { name: 'Post a job' })).toHaveAttribute(
      'href',
      '/customer/requests/new'
    );
  });
});
