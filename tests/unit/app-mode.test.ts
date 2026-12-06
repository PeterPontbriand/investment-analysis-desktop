import { afterEach, describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  return import('../../src/appVersion.ts');
}

describe('the application mode', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is normal unless the sandbox sets its variable', async () => {
    expect((await load()).sandboxMode).toBe(false);
  });

  it('is sandbox when the variable is 1', async () => {
    vi.stubEnv('VITE_IAD_SANDBOX', '1');
    expect((await load()).sandboxMode).toBe(true);
  });

  it('is normal for any other value', async () => {
    vi.stubEnv('VITE_IAD_SANDBOX', '0');
    expect((await load()).sandboxMode).toBe(false);
  });
});
