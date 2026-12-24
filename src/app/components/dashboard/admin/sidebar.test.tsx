import { render, screen } from '@testing-library/react';
import { AdminSidebar } from './sidebar';

jest.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-feature-flags', () => ({
  useFeatureFlags: () => ({ data: undefined }),
  useFlagValues: () => undefined,
}));

it('lists the Feature flags entry', () => {
  render(<AdminSidebar />);
  expect(screen.getAllByText('Feature flags').length).toBeGreaterThan(0);
});

it('keeps both the Shopping configuration and the Feature flags entries, in that order', () => {
  render(<AdminSidebar />);
  const config = screen.getAllByText('Shopping configuration')[0];
  const flags = screen.getAllByText('Feature flags')[0];
  // DOCUMENT_POSITION_FOLLOWING: `flags` comes after `config`
  expect(config.compareDocumentPosition(flags) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('leaves out the sections an admin’s role doesn’t include', () => {
  render(<AdminSidebar can={(permission) => permission === 'users.view'} />);
  expect(screen.getAllByText('Users').length).toBeGreaterThan(0);
  expect(screen.queryByText('Admin team')).not.toBeInTheDocument();
  expect(screen.queryByText('Feature flags')).not.toBeInTheDocument();
});
