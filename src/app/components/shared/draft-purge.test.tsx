import { render } from '@testing-library/react';
import { DraftPurge } from './draft-purge';

describe('DraftPurge', () => {
  beforeEach(() => localStorage.clear());

  it('removes legacy unscoped drafts but keeps per-user drafts, renders nothing', () => {
    localStorage.setItem('shopper_onboarding_draft', '{"pii":1}');
    localStorage.setItem('handyman_onboarding_draft', '{"pii":2}');
    localStorage.setItem('shopper_onboarding_draft:u1', '{"ok":1}');

    const { container } = render(<DraftPurge />);

    expect(container).toBeEmptyDOMElement();
    expect(localStorage.getItem('shopper_onboarding_draft')).toBeNull();
    expect(localStorage.getItem('handyman_onboarding_draft')).toBeNull();
    expect(localStorage.getItem('shopper_onboarding_draft:u1')).toBe('{"ok":1}');
  });
});
