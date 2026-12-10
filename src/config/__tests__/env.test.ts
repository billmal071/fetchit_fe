describe('env.NEXT_PUBLIC_API_URL', () => {
  const original = { ...process.env };
  const setEnv = (vars: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete (process.env as Record<string, string | undefined>)[k];
      else (process.env as Record<string, string | undefined>)[k] = v;
    }
  };

  beforeEach(() => jest.resetModules());
  afterEach(() => {
    process.env = { ...original };
  });

  it('throws in production when unset', () => {
    setEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_URL: '' });
    expect(() => require('../env')).toThrow('NEXT_PUBLIC_API_URL');
  });

  it('uses the configured value in production', () => {
    setEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://api.example.com' });
    expect(require('../env').env.NEXT_PUBLIC_API_URL).toBe('https://api.example.com');
  });

  it('falls back to the dev URL outside production', () => {
    setEnv({ NODE_ENV: 'test', NEXT_PUBLIC_API_URL: '' });
    expect(require('../env').env.NEXT_PUBLIC_API_URL).toContain('sslip.io');
  });
});
