import { render, screen } from '@testing-library/react';
import { ProfileView } from './profile-view';
import { GeneralTab } from './settings/general-tab';

jest.mock('./settings/account-card', () => ({ AccountCard: () => null }));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));

describe('handyman notification preferences', () => {
  it('offers no switches the API cannot save', () => {
    render(
      <>
        <ProfileView
          name="Bola"
          isVerified={false}
          categories={[]}
          jobsCompleted={0}
          rating={0}
          isStatsLoading={false}
          onEdit={() => {}}
        />
        <GeneralTab />
      </>
    );
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});
