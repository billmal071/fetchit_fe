import { draftKey, omitFields, saveDraft } from './onboarding-draft';

describe('onboarding drafts', () => {
  afterEach(() => jest.restoreAllMocks());

  it('scopes the key by user id', () => {
    expect(draftKey('shopper_onboarding_draft', 'u1')).toBe('shopper_onboarding_draft:u1');
  });

  it('omits sensitive fields without mutating the source', () => {
    const src = { a: 1, password: 'p', idNumber: '1' };
    expect(omitFields(src, ['password', 'idNumber'])).toEqual({ a: 1 });
    expect(src.password).toBe('p');
  });

  it('does not throw when storage quota is exceeded', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(() => saveDraft('k', { a: 1 })).not.toThrow();
  });
});
