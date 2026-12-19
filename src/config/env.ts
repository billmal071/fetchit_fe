const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Environment variable ${key} is not defined`);
  }
  return value;
};

export const env = {
  NODE_ENV: getEnvVar('NODE_ENV', 'development'),
  NEXT_PUBLIC_API_URL:
    process.env.NEXT_PUBLIC_API_URL || 'https://fetchit.83.136.251.3.sslip.io/api/v1',
  // Static access: Next only inlines `process.env.NEXT_PUBLIC_*` written out in
  // full, so a lookup through getEnvVar is undefined in the browser bundle.
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  /** Shown on Help. Null until there is a real inbox. */
  NEXT_PUBLIC_SUPPORT_EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null,
} as const;

export type Env = typeof env;
