import { formatEarnings, selectDashboard } from './handyman-adapters';

type Dashboard = Parameters<typeof selectDashboard>[0];
const earnings = (stats: object) =>
  formatEarnings(selectDashboard({ stats } as unknown as Dashboard).earnings);

describe('handyman earnings', () => {
  it('shows a dash when the API sends no figure, not a false ₦0', () => {
    expect(earnings({ ongoingCount: 0, completedCount: 1 })).toBe('—');
  });

  it('shows the figure when there is one, including a real zero', () => {
    expect(earnings({ totalEarnings: 9000 })).toContain('9,000');
    expect(earnings({ totalEarnings: 0 })).not.toBe('—');
  });
});
