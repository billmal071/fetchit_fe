const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Environment variable ${key} is not defined`);
  }
  return value;
};

export const env = {
  NODE_ENV: getEnvVar('NODE_ENV', 'development'),
  NEXT_PUBLIC_API_URL: getEnvVar(
    'NEXT_PUBLIC_API_URL',
    'https://fetchit.83.136.251.3.sslip.io/api/v1'
  ),
  NEXT_PUBLIC_APP_URL: getEnvVar('NEXT_PUBLIC_APP_URL', 'http://localhost:3000'),
} as const;

export type Env = typeof env;
