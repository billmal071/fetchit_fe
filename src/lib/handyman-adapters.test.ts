import type { HandymanApplication, ServiceRequest } from '@/types/handyman';
import {
  applicationBadgeFor,
  declinedApplications,
  declinedRequests,
  findNewlyAcceptedApplication,
  hiddenRequestIds,
  isRequestHiddenByApplication,
  markAcceptanceNoticeSeen,
  ongoingApplicationCount,
  shouldRedirectToOngoing,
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

const LOGIN = '2026-11-25T12:00:00.000Z';
const AFTER = '2026-11-25T12:30:00.000Z';
const BEFORE = '2026-11-25T11:00:00.000Z';
const LATER = '2026-11-25T12:45:00.000Z';

/** A rejected application on an OPEN request whose own updatedAt is `requestUpdatedAt`. */
function rejectedOnOpen(requestUpdatedAt?: string): HandymanApplication {
  const rejected = app('REJECTED', 'OPEN');
  return {
    ...rejected,
    serviceRequest: { ...rejected.serviceRequest!, updatedAt: requestUpdatedAt } as ServiceRequest,
  };
}

function app(
  status: string,
  requestStatus?: string,
  overrides: Partial<HandymanApplication> = {}
): HandymanApplication {
  return {
    id: `app-${status}-${requestStatus ?? 'none'}`,
    serviceRequestId: `req-${status}-${requestStatus ?? 'none'}`,
    status,
    updatedAt: AFTER,
    ...(requestStatus
      ? {
          serviceRequest: {
            id: `req-${status}-${requestStatus}`,
            status: requestStatus,
          } as ServiceRequest,
        }
      : {}),
    ...overrides,
  } as HandymanApplication;
}

describe('findNewlyAcceptedApplication', () => {
  it('finds an acceptance from this session whose job is ASSIGNED', () => {
    const accepted = app('ACCEPTED', 'ASSIGNED');
    expect(findNewlyAcceptedApplication([app('PENDING', 'OPEN'), accepted], LOGIN)).toBe(accepted);
  });

  it('ignores old acceptances and started jobs', () => {
    expect(
      findNewlyAcceptedApplication([app('ACCEPTED', 'ASSIGNED', { updatedAt: BEFORE })], LOGIN)
    ).toBeUndefined();
    expect(findNewlyAcceptedApplication([app('ACCEPTED', 'IN_PROGRESS')], LOGIN)).toBeUndefined();
  });

  it('shows no notice and does not crash when serviceRequest is absent', () => {
    expect(findNewlyAcceptedApplication([app('ACCEPTED')], LOGIN)).toBeUndefined();
  });
});

describe('declinedRequests', () => {
  it('returns requests given to someone else in this session', () => {
    const result = declinedRequests(
      [
        app('REJECTED', 'ASSIGNED'),
        app('REJECTED', 'IN_PROGRESS'),
        app('REJECTED', 'COMPLETED'),
        app('REJECTED', 'AWAITING_CONFIRMATION'),
      ],
      LOGIN
    );
    expect(result.map((r) => r.status)).toEqual([
      'ASSIGNED',
      'IN_PROGRESS',
      'COMPLETED',
      'AWAITING_CONFIRMATION',
    ]);
  });

  it('treats a rejection the request was not modified after as an explicit decline, even while OPEN', () => {
    // The customer's Decline rejects only the application; the request stays OPEN
    // and untouched, so its updatedAt is not newer than the application's.
    const declined = rejectedOnOpen(BEFORE);
    expect(declinedApplications([declined], LOGIN)).toEqual([declined]);
    expect(declinedRequests([declined], LOGIN)).toEqual([declined.serviceRequest]);
    expect(declinedRequests([rejectedOnOpen(AFTER)], LOGIN)).toHaveLength(1);
  });

  it('does not treat a rejection on a reopened request (modified after the rejection) as declined', () => {
    expect(declinedRequests([rejectedOnOpen(LATER)], LOGIN)).toEqual([]);
    expect(declinedApplications([rejectedOnOpen(LATER)], LOGIN)).toEqual([]);
  });

  it('falls back to "reopened" on an OPEN request when the timestamps cannot be compared', () => {
    expect(declinedRequests([app('REJECTED', 'OPEN')], LOGIN)).toEqual([]);
    expect(declinedRequests([rejectedOnOpen(undefined)], LOGIN)).toEqual([]);
    expect(declinedRequests([rejectedOnOpen('garbage')], LOGIN)).toEqual([]);
  });

  it('never returns cancelled requests or rejections from before this login', () => {
    expect(declinedRequests([app('REJECTED', 'CANCELLED')], LOGIN)).toEqual([]);
    expect(declinedRequests([app('REJECTED', 'ASSIGNED', { updatedAt: BEFORE })], LOGIN)).toEqual(
      []
    );
  });

  it('skips rejections without serviceRequest', () => {
    expect(declinedRequests([app('REJECTED')], LOGIN)).toEqual([]);
  });
});

describe('applicationBadgeFor', () => {
  it('shows no badge for a rejection whose request reopened, so Apply is offered', () => {
    expect(applicationBadgeFor(rejectedOnOpen(LATER), LOGIN)).toBeUndefined();
    expect(applicationBadgeFor(app('REJECTED', 'OPEN'), LOGIN)).toBeUndefined();
  });

  it('shows REJECTED for an explicit decline of a still-OPEN request', () => {
    expect(applicationBadgeFor(rejectedOnOpen(BEFORE), LOGIN)).toBe('REJECTED');
  });

  it('shows no badge for an old explicit decline on an OPEN request', () => {
    const old = { ...rejectedOnOpen(BEFORE), updatedAt: BEFORE };
    expect(applicationBadgeFor(old, LOGIN)).toBeUndefined();
  });

  it('shows REJECTED for a current-session rejection on a job given away', () => {
    expect(applicationBadgeFor(app('REJECTED', 'ASSIGNED'), LOGIN)).toBe('REJECTED');
  });

  it('shows no badge for old or cancelled-request rejections', () => {
    expect(
      applicationBadgeFor(app('REJECTED', 'ASSIGNED', { updatedAt: BEFORE }), LOGIN)
    ).toBeUndefined();
    expect(applicationBadgeFor(app('REJECTED', 'CANCELLED'), LOGIN)).toBeUndefined();
  });

  it('shows no badge for a rejection without serviceRequest', () => {
    expect(applicationBadgeFor(app('REJECTED'), LOGIN)).toBeUndefined();
  });

  it('passes PENDING and ACCEPTED through and ignores unknown or missing applications', () => {
    expect(applicationBadgeFor(app('PENDING', 'OPEN'), LOGIN)).toBe('PENDING');
    expect(applicationBadgeFor(app('ACCEPTED', 'ASSIGNED'), LOGIN)).toBe('ACCEPTED');
    expect(applicationBadgeFor(app('WITHDRAWN', 'OPEN'), LOGIN)).toBeUndefined();
    expect(applicationBadgeFor(undefined, LOGIN)).toBeUndefined();
    expect(applicationBadgeFor(null, LOGIN)).toBeUndefined();
  });
});

describe('ongoingApplicationCount', () => {
  it('counts accepted applications whose job is underway', () => {
    expect(
      ongoingApplicationCount([
        app('ACCEPTED', 'ASSIGNED'),
        app('ACCEPTED', 'IN_PROGRESS', { id: 'x', serviceRequestId: 'y' }),
        app('ACCEPTED', 'COMPLETED'),
        app('PENDING', 'ASSIGNED'),
      ])
    ).toBe(2);
  });

  it('counts 0 without serviceRequest', () => {
    expect(ongoingApplicationCount([app('ACCEPTED')])).toBe(0);
  });
});

describe('shouldRedirectToOngoing', () => {
  const application = app('ACCEPTED', 'ASSIGNED');

  it('redirects from the new tab for an unseen acceptance', () => {
    expect(shouldRedirectToOngoing({ tab: 'new', application, seen: () => false })).toBe(true);
  });

  it('redirects only once: after it is marked seen, returning to New does not bounce', () => {
    sessionStorage.clear();
    resetAcceptanceNoticeMemory();
    const seen = wasAcceptanceNoticeSeen;
    expect(shouldRedirectToOngoing({ tab: 'new', application, seen })).toBe(true);
    markAcceptanceNoticeSeen(application.id);
    expect(shouldRedirectToOngoing({ tab: 'new', application, seen })).toBe(false);
    resetAcceptanceNoticeMemory();
    sessionStorage.clear();
  });

  it('never redirects from other tabs or without an application', () => {
    expect(shouldRedirectToOngoing({ tab: 'ongoing', application, seen: () => false })).toBe(false);
    expect(shouldRedirectToOngoing({ tab: 'new', seen: () => false })).toBe(false);
  });

  it('treats a tab-less page (dashboard) like the new tab', () => {
    expect(shouldRedirectToOngoing({ application, seen: () => false })).toBe(true);
  });
});

describe('request visibility for the handyman own application', () => {
  it('keeps a reopened (OPEN) request visible after a REJECTED application', () => {
    expect(isRequestHiddenByApplication(app('REJECTED', 'OPEN'))).toBe(false);
  });

  it('hides a request given to someone else', () => {
    expect(isRequestHiddenByApplication(app('REJECTED', 'ASSIGNED'))).toBe(true);
    expect(isRequestHiddenByApplication(app('REJECTED', 'IN_PROGRESS'))).toBe(true);
  });

  it('hides an accepted request, whatever its status', () => {
    expect(isRequestHiddenByApplication(app('ACCEPTED', 'ASSIGNED'))).toBe(true);
    expect(isRequestHiddenByApplication(app('ACCEPTED'))).toBe(true);
  });

  it('falls back to hiding REJECTED when serviceRequest is absent', () => {
    expect(isRequestHiddenByApplication(app('REJECTED'))).toBe(true);
  });

  it('does not hide PENDING or WITHDRAWN', () => {
    expect(isRequestHiddenByApplication(app('PENDING', 'OPEN'))).toBe(false);
    expect(isRequestHiddenByApplication(app('WITHDRAWN', 'OPEN'))).toBe(false);
  });

  it('builds the hidden id set', () => {
    const open = app('REJECTED', 'OPEN');
    const taken = app('REJECTED', 'ASSIGNED');
    expect(hiddenRequestIds([open, taken])).toEqual(new Set([taken.serviceRequestId]));
  });
});
