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
      label: 'At least one special character',
      met: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    },
  ];
};

export const getPasswordStrength = (password: string): 'weak' | 'medium' | 'strong' => {
  const requirements = checkPasswordRequirements(password);
  const metCount = requirements.filter((req) => req.met).length;

  if (metCount < 3) return 'weak';
  if (metCount < 5) return 'medium';
  return 'strong';
};

