/**
 * Mirrors the backend rule (fetchit_be REGEX_PATTERNS.PASSWORD): the only
 * special characters accepted are `@$!%*?&`, and nothing outside letters,
 * digits and those may appear. Keep in sync with the API.
 */
export const PASSWORD_SPECIAL_CHARS = '@$!%*?&';
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
const SPECIAL_REGEX = /[@$!%*?&]/;
const ALLOWED_CHARS_REGEX = /^[A-Za-z\d@$!%*?&]*$/;

export const PASSWORD_ALLOWED_CHARS_MESSAGE = `Password can only contain letters, numbers and these symbols: ${PASSWORD_SPECIAL_CHARS}`;
export const PASSWORD_SPECIAL_MESSAGE = `Password must contain at least one special character (${PASSWORD_SPECIAL_CHARS})`;
export { SPECIAL_REGEX as PASSWORD_SPECIAL_REGEX, ALLOWED_CHARS_REGEX as PASSWORD_ALLOWED_CHARS_REGEX };

export interface PasswordRequirement {
  label: string;
  met: boolean;
}

export const checkPasswordRequirements = (password: string): PasswordRequirement[] => {
  return [
    {
      label: 'At least 8 characters',
      met: password.length >= 8,
    },
    {
      label: 'At least one uppercase letter',
      met: /[A-Z]/.test(password),
    },
    {
      label: 'At least one lowercase letter',
      met: /[a-z]/.test(password),
    },
    {
      label: 'At least one number',
      met: /[0-9]/.test(password),
    },
    {
      label: `At least one special character (${PASSWORD_SPECIAL_CHARS})`,
      met: SPECIAL_REGEX.test(password),
    },
    {
      label: 'Only letters, numbers and the symbols above',
      met: password.length > 0 && ALLOWED_CHARS_REGEX.test(password),
    },
  ];
};

export const getPasswordStrength = (password: string): 'weak' | 'medium' | 'strong' => {
  // Too short to register: never rate it above weak, whatever else it has.
  if (password.length < 8) return 'weak';
  const requirements = checkPasswordRequirements(password);
  const metCount = requirements.filter((req) => req.met).length;

  if (metCount < 3) return 'weak';
  // 'strong' means the backend would accept it.
  return PASSWORD_REGEX.test(password) ? 'strong' : 'medium';
};

