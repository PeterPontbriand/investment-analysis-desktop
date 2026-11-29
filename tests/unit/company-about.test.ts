import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../src/api/client.ts';
import { createCompanyAbout } from '../../src/api/companyAbout.ts';
import {
  aboutDocuments,
  companyAboutReply,
  lookedUpAbout,
} from '../fixtures/api/companyAbout.ts';
import { failure, type Reply } from '../fixtures/api/server.ts';

// A client over the fixture answers, which a test may replace one request at a
// time.
function setup(
  override: (url: URL, method: string) => Reply | undefined = () => undefined,
) {
  const calls: string[] = [];
  const fetchStub = vi.fn(
    (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url.pathname}`);
      const reply =
        override(url, method) ??
        companyAboutReply(url.pathname, method) ??
        failure(404, 'endpoint_not_found', 'No such endpoint.');
      return Promise.resolve(
        new Response(JSON.stringify(reply.body), {
          status: reply.status,
          headers: reply.language ? { 'Content-Language': reply.language } : {},
        }),
      );
    },
  );
  const api = createApiClient({
    baseUrl: 'http://127.0.0.1:5000',
    token: 't',
    locale: () => 'en',
    engineStatus: () => Promise.resolve('running'),
    fetch: fetchStub as unknown as typeof fetch,
  });
  return { about: createCompanyAbout(() => Promise.resolve(api)), calls };
}

describe('company details cache (D417)', () => {
  it('asks once per ticker, however the ticker is written', async () => {
    const { about, calls } = setup();
    const first = await about.read('ACME');
    await about.read(' acme ');
    expect(first).toEqual({ kind: 'stored', about: aboutDocuments.ACME });
    expect(calls).toEqual(['GET /v1/company-about/ACME']);
    await about.read('MSFT');
    expect(calls).toHaveLength(2);
  });

  it('keeps that none are stored (404 company_about_not_found)', async () => {
    const { about, calls } = setup();
    expect(await about.read('OLD')).toEqual({ kind: 'none' });
    expect(await about.read('OLD')).toEqual({ kind: 'none' });
    expect(calls).toEqual(['GET /v1/company-about/OLD']);
  });

  it('does not keep a failed request, and does not call it none', async () => {
    let fail = true;
    const { about, calls } = setup((url, method) =>
      fail && method === 'GET'
        ? failure(503, 'database_busy', 'Busy.')
        : undefined,
    );
    await expect(about.read('ACME')).rejects.toMatchObject({ status: 503 });
    fail = false;
    expect(await about.read('ACME')).toEqual({
      kind: 'stored',
      about: aboutDocuments.ACME,
    });
    expect(calls).toHaveLength(2);
  });

  it('answers a 404 other than company_about_not_found as a failure', async () => {
    const { about } = setup(() =>
      failure(404, 'endpoint_not_found', 'No such endpoint.'),
    );
    await expect(about.read('ACME')).rejects.toMatchObject({ status: 404 });
  });

  it('looks up with a POST, and the lookup replaces the cached copy', async () => {
    const { about, calls } = setup();
    expect(await about.read('BOLT')).toEqual({ kind: 'none' });
    const found = await about.lookUp('bolt');
    expect(found).toEqual({ kind: 'found', about: lookedUpAbout('BOLT') });
    expect(await about.read('BOLT')).toEqual({
      kind: 'stored',
      about: lookedUpAbout('BOLT'),
    });
    expect(calls).toEqual([
      'GET /v1/company-about/BOLT',
      'POST /v1/company-about/BOLT/lookup',
    ]);
  });

  it('maps a lookup answered with 404 provider_no_data to "none found"', async () => {
    const { about } = setup((url, method) =>
      method === 'POST'
        ? failure(404, 'provider_no_data', 'The source has nothing.')
        : undefined,
    );
    expect(await about.lookUp('BOLT')).toEqual({ kind: 'none_found' });
    // Nothing was cached by the lookup: the stored state is still asked for.
    expect(await about.read('BOLT')).toEqual({ kind: 'none' });
  });

  it('shows another lookup failure as a failure, and keeps the cached copy', async () => {
    const { about } = setup((url, method) =>
      method === 'POST'
        ? failure(502, 'provider_unreachable', 'No answer.')
        : undefined,
    );
    await about.read('ACME');
    await expect(about.lookUp('ACME')).rejects.toMatchObject({ status: 502 });
    expect(await about.read('ACME')).toEqual({
      kind: 'stored',
      about: aboutDocuments.ACME,
    });
  });
});
