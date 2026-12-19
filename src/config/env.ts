const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Environment variable ${key} is not defined`);
  }
  return value;
};

const DEV_API_URL = 'https://fetchit.83.136.251.3.sslip.io/api/v1';

// Fail closed: a production build without NEXT_PUBLIC_API_URL must not silently
// point at the dev backend (it would send user credentials there).
const resolveApiUrl = (): string => {
  const url = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (url) return url;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('NEXT_PUBLIC_API_URL must be set for production builds');
  }
  return DEV_API_URL;
};

export const env = {
  NODE_ENV: getEnvVar('NODE_ENV', 'development'),
  NEXT_PUBLIC_API_URL: resolveApiUrl(),
  // Static access: Next only inlines `process.env.NEXT_PUBLIC_*` written out in
  // full, so a lookup through getEnvVar is undefined in the browser bundle.
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  /** Shown on Help. Null until there is a real inbox. */
  NEXT_PUBLIC_SUPPORT_EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null,
} as const;

export type Env = typeof env;
