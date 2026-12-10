describe('env.NEXT_PUBLIC_API_URL', () => {
  const original = { ...process.env };
  const setEnv = (vars: Record<string, string>) => {
    Object.assign(process.env, vars);
  };
  const loadEnv = async () => {
    let mod: typeof import('../env') | undefined;
    await jest.isolateModulesAsync(async () => {
      mod = await import('../env');
    });
    return mod!.env;
  };

  afterEach(() => {
    process.env = { ...original };
  });

  it('throws in production when unset', async () => {
    setEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_URL: '' });
    await expect(loadEnv()).rejects.toThrow('NEXT_PUBLIC_API_URL');
  });

  it('throws in production when whitespace-only', async () => {
    setEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_URL: '   ' });
    await expect(loadEnv()).rejects.toThrow('NEXT_PUBLIC_API_URL');
  });

  it('uses the configured value in production', async () => {
    setEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://api.example.com' });
    expect((await loadEnv()).NEXT_PUBLIC_API_URL).toBe('https://api.example.com');
  });

  it('falls back to the dev URL outside production', async () => {
    setEnv({ NODE_ENV: 'test', NEXT_PUBLIC_API_URL: '' });
    expect((await loadEnv()).NEXT_PUBLIC_API_URL).toContain('sslip.io');
  });
});
