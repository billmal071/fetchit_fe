import { registerSchema, resetPasswordSchema } from './auth';
import {
  checkPasswordRequirements,
  PASSWORD_ALLOWED_CHARS_MESSAGE,
  PASSWORD_REGEX,
  getPasswordStrength,
} from '@/lib/utils/password-strength';

const base = { username: 'bola_1', email: 'b@x.com', phone: '+2348012345678' };
const firstError = (password: string) => {
  const r = registerSchema.safeParse({ ...base, password });
  return r.success ? null : r.error.issues[0].message;
};

describe('password rules match the backend', () => {
  it.each(['Passw0rd#1', 'Passw0rd 1', 'Passw0rd^1'])('rejects %s with a clear message', (pw) => {
    expect(firstError(pw)).toBe(PASSWORD_ALLOWED_CHARS_MESSAGE);
  });

  it('asks for a special character when there is none', () => {
    expect(firstError('Passw0rdd')).toMatch(/special character \(@\$!%\*\?&\)/);
  });

  it.each(['Passw0rd@1', 'Passw0rd$1', 'Passw0rd!1', 'Passw0rd%1', 'Passw0rd*1', 'Passw0rd?1', 'Passw0rd&1'])(
    'accepts %s',
    (pw) => {
      expect(firstError(pw)).toBeNull();
      expect(PASSWORD_REGEX.test(pw)).toBe(true);
    }
  );

  it('schema agrees with the frontend mirror of the backend regex on every sample', () => {
    for (const pw of ['Passw0rd#1', 'Passw0rd@1', 'Passw0rd1', 'passw0rd@1', 'PASSW0RD@1', 'Password@', 'Pa0@', 'Passw0rd@é']) {
      expect(firstError(pw) === null).toBe(PASSWORD_REGEX.test(pw));
    }
  });

  it('applies to reset-password too', () => {
    const r = resetPasswordSchema.safeParse({ password: 'Passw0rd#1', confirmPassword: 'Passw0rd#1' });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0].message).toBe(PASSWORD_ALLOWED_CHARS_MESSAGE);
  });

  it('strength meter is only strong for passwords the backend accepts', () => {
    expect(getPasswordStrength('Passw0rd#1')).toBe('medium');
    expect(getPasswordStrength('Passw0rd@1')).toBe('strong');
    expect(getPasswordStrength('abc')).toBe('weak');
  });

  it('strength meter rates anything under the minimum length as weak', () => {
    for (const pw of ['Abc', 'A1', 'Ab1@', 'Abcde1@']) {
      expect(getPasswordStrength(pw)).toBe('weak');
    }
    expect(getPasswordStrength('Abcdefgh')).toBe('medium');
  });

  it('flags characters the backend refuses in the requirements list', () => {
    const met = (pw: string) => checkPasswordRequirements(pw).map((r) => r.met);
    expect(met('Abcdefg1#')).toEqual([true, true, true, true, false, false]);
    expect(met('Abcdefg1@')).toEqual([true, true, true, true, true, true]);
    expect(met('')).toEqual([false, false, false, false, false, false]);
    expect(getPasswordStrength('Abcdefg1#')).toBe('medium');
    expect(getPasswordStrength('Abcdefg1@')).toBe('strong');
  });
});
