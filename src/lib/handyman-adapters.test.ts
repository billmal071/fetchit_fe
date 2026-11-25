import {
  markAcceptanceNoticeSeen,
  resetAcceptanceNoticeMemory,
  toKnownApplicationStatus,
  wasAcceptanceNoticeSeen,
  wasUpdatedAfterLogin,
} from './handyman-adapters';

describe('wasUpdatedAfterLogin', () => {
  it('recognizes a status change in the current login', () => {
    expect(
      wasUpdatedAfterLogin('2026-11-25T12:01:00.000Z', '2026-11-25T12:00:00.000Z')
    ).toBe(true);
  });

  describe('toKnownApplicationStatus', () => {
    it('keeps supported application states and ignores unknown states', () => {
      expect(toKnownApplicationStatus('PENDING')).toBe('PENDING');
      expect(toKnownApplicationStatus('ACCEPTED')).toBe('ACCEPTED');
      expect(toKnownApplicationStatus('REJECTED')).toBe('REJECTED');
      expect(toKnownApplicationStatus('WITHDRAWN')).toBeUndefined();
    });

    describe('acceptance notice session state', () => {
      beforeEach(() => {
        sessionStorage.clear();
        resetAcceptanceNoticeMemory();
        jest.restoreAllMocks();
      });

      it('records each accepted application notice once per browser session', () => {
        expect(wasAcceptanceNoticeSeen('application-1')).toBe(false);
        markAcceptanceNoticeSeen('application-1');
        expect(wasAcceptanceNoticeSeen('application-1')).toBe(true);
        expect(wasAcceptanceNoticeSeen('application-2')).toBe(false);
      });

      it('does not throw when sessionStorage is unavailable, and still remembers within the page', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
          throw new Error('blocked');
        });
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new Error('blocked');
        });

        expect(wasAcceptanceNoticeSeen('application-1')).toBe(false);
        expect(() => markAcceptanceNoticeSeen('application-1')).not.toThrow();
        expect(wasAcceptanceNoticeSeen('application-1')).toBe(true);
        expect(wasAcceptanceNoticeSeen('application-2')).toBe(false);
      });
    });
  });

  it('hides older or un-timestamped status changes', () => {
    expect(
      wasUpdatedAfterLogin('2026-11-25T11:59:00.000Z', '2026-11-25T12:00:00.000Z')
    ).toBe(false);
    expect(wasUpdatedAfterLogin(undefined, '2026-11-25T12:00:00.000Z')).toBe(false);
  });
});
