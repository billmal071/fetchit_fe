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
