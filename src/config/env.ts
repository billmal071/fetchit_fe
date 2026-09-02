const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Environment variable ${key} is not defined`);
  }
  return value;
};

export const env = {
  NODE_ENV: getEnvVar('NODE_ENV', 'development'),
  NEXT_PUBLIC_API_URL: getEnvVar('NEXT_PUBLIC_API_URL', 'https://dev.api.fetchit.com.ng/api/v1'),
  NEXT_PUBLIC_APP_URL: getEnvVar('NEXT_PUBLIC_APP_URL', 'http://localhost:3000'),
  /**
   * Object-storage endpoint that turns a File into a public URL. Optional:
   * the API's document routes only accept an already-hosted `fileUrl`, so
   * verification uploads stay disabled until this is set. See lib/uploads.ts.
   */
  NEXT_PUBLIC_UPLOAD_URL: process.env.NEXT_PUBLIC_UPLOAD_URL ?? '',
} as const;

export type Env = typeof env;
