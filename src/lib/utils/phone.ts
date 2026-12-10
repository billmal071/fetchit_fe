export const normalizePhoneNumber = (phone: string): string => {
  const trimmedPhone = phone.trim();

  if (trimmedPhone.startsWith('0')) {
    return `+234${trimmedPhone.slice(1)}`;
  }

  if (trimmedPhone.startsWith('+234')) {
    return trimmedPhone;
  }

  if (trimmedPhone.startsWith('234')) {
    return `+${trimmedPhone}`;
  }

  if (!trimmedPhone.startsWith('+')) {
    return `+${trimmedPhone}`;
  }

  return trimmedPhone;
};



/** Mirrors the backend REGEX_PATTERNS.PHONE (E.164). */
export const API_PHONE_PATTERN = /^\+?[1-9]\d{1,14}$/;

/**
 * Prepares a free-typed phone number for the API. Returns `undefined` for an
 * empty value (omit the field, the backend rejects ''), `null` when it is not
 * a valid number, otherwise the number normalised to +234… / E.164.
 */
export const toApiPhone = (raw: string): string | null | undefined => {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return undefined;
  const normalised = normalizePhoneNumber(cleaned);
  return API_PHONE_PATTERN.test(normalised) ? normalised : null;
};
