import { ApiError } from './api-client';
import {
  canDecideApplication,
  decisionVersion,
  formatAvailability,
  formatLocation,
  isApplicationChangedError,
  stateLabel,
} from './admin-shoppers';

describe('canDecideApplication', () => {
  it('is true only for VERIFICATION_PENDING', () => {
    expect(canDecideApplication('VERIFICATION_PENDING')).toBe(true);
    expect(canDecideApplication('APPROVED')).toBe(false);
    expect(canDecideApplication('VERIFICATION_REQUIRES_UPDATE')).toBe(false);
    expect(canDecideApplication(undefined)).toBe(false);
  });
});

describe('formatAvailability', () => {
  it('sorts Monday to Sunday and formats hours', () => {
    const result = formatAvailability([
      { weekday: 'SUNDAY', startTime: '10:00' },
      { weekday: 'MONDAY', startTime: '09:00', endTime: '17:00' },
      { weekday: 'FRIDAY' },
    ]);
    expect(result.map((r) => r.day)).toEqual(['Monday', 'Friday', 'Sunday']);
    expect(result.map((r) => r.hours)).toEqual(['09:00 – 17:00', 'All day', '10:00']);
  });

  it('handles missing input', () => {
    expect(formatAvailability(undefined)).toEqual([]);
  });
});

describe('formatLocation / stateLabel', () => {
  it('joins city and state when present', () => {
    expect(formatLocation({ name: 'Balogun', city: 'Lagos Island', state: 'Lagos' })).toBe(
      'Balogun (Lagos Island, Lagos)'
    );
    expect(formatLocation({ name: 'Balogun' })).toBe('Balogun');
  });

  it('labels states', () => {
    expect(stateLabel('VERIFICATION_PENDING')).toBe('Awaiting review');
  });
});

describe('decisionVersion', () => {
  const at = '2026-11-20T10:00:00.000Z';
  it('returns submittedAt for a pending application', () => {
    expect(decisionVersion({ accountState: 'VERIFICATION_PENDING', submittedAt: at })).toBe(at);
  });
  it('is null when submittedAt is null, missing or empty', () => {
    expect(decisionVersion({ accountState: 'VERIFICATION_PENDING', submittedAt: null })).toBeNull();
    expect(decisionVersion({ accountState: 'VERIFICATION_PENDING' })).toBeNull();
    expect(decisionVersion({ accountState: 'VERIFICATION_PENDING', submittedAt: '' })).toBeNull();
  });
  it('is null when not pending or no application', () => {
    expect(decisionVersion({ accountState: 'APPROVED', submittedAt: at })).toBeNull();
    expect(decisionVersion(undefined)).toBeNull();
  });
});

describe('isApplicationChangedError', () => {
  it('is true for a 409: resubmitted since it was loaded', () => {
    expect(isApplicationChangedError({ statusCode: 409 })).toBe(true);
    expect(isApplicationChangedError(new ApiError('x', 409))).toBe(true);
  });

  it('is true for the 400 the API sends when another admin already decided it', () => {
    const decided = new ApiError(
      'Invalid verification status transition',
      400,
      'Bad Request',
      '/admin/shopper-verification/p1/approve',
      'INVALID_VERIFICATION_TRANSITION'
    );
    expect(isApplicationChangedError(decided)).toBe(true);
    expect(isApplicationChangedError({ code: 'INVALID_VERIFICATION_TRANSITION' })).toBe(true);
  });

  it('is false for other failures, which a retry or a fix can still resolve', () => {
    expect(isApplicationChangedError(new ApiError('x', 400))).toBe(false);
    expect(
      isApplicationChangedError(new ApiError('x', 400, 'Bad Request', '/p', 'VALIDATION_ERROR'))
    ).toBe(false);
    expect(isApplicationChangedError(new ApiError('x', 500))).toBe(false);
    expect(isApplicationChangedError(new Error('x'))).toBe(false);
    expect(isApplicationChangedError(null)).toBe(false);
  });
});
