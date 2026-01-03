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


