import { ApiError } from './api-client';
import {
  MAX_REJECT_REASON_LENGTH,
  canDecideApplication,
  decisionVersion,
  formatAvailability,
  formatLocation,
  isStaleApplicationError,
  stateLabel,
  validateRejectReason,
} from './admin-shoppers';

describe('canDecideApplication', () => {
  it('is true only for VERIFICATION_PENDING', () => {
    expect(canDecideApplication('VERIFICATION_PENDING')).toBe(true);
    expect(canDecideApplication('APPROVED')).toBe(false);
    expect(canDecideApplication('VERIFICATION_REQUIRES_UPDATE')).toBe(false);
    expect(canDecideApplication(undefined)).toBe(false);
  });
});

describe('validateRejectReason', () => {
  it('rejects empty and whitespace-only reasons', () => {
    expect(validateRejectReason('')).not.toBeNull();
    expect(validateRejectReason('   \n ')).not.toBeNull();
  });

  it('accepts a normal reason and one at the limit', () => {
    expect(validateRejectReason('Add a market')).toBeNull();
    expect(validateRejectReason('a'.repeat(MAX_REJECT_REASON_LENGTH))).toBeNull();
  });

  it('measures the trimmed text, like the API', () => {
    expect(validateRejectReason(` ${'a'.repeat(MAX_REJECT_REASON_LENGTH)} `)).toBeNull();
    expect(validateRejectReason('a'.repeat(MAX_REJECT_REASON_LENGTH + 1))).not.toBeNull();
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

describe('isStaleApplicationError', () => {
  it('is true only for a 409 status', () => {
    expect(isStaleApplicationError({ statusCode: 409 })).toBe(true);
    expect(isStaleApplicationError(new ApiError('x', 409))).toBe(true);
    expect(isStaleApplicationError(new ApiError('x', 400))).toBe(false);
    expect(isStaleApplicationError(new Error('x'))).toBe(false);
    expect(isStaleApplicationError(null)).toBe(false);
  });
});
