import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from '../../src/api/client.ts';
import { info } from '../fixtures/api/data.ts';

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', ...init.headers },
    status: init.status ?? 200,
  });
}

function client(fetchStub: typeof fetch, status = vi.fn()) {
  return createApiClient({
    baseUrl: 'http://127.0.0.1:5000',
    token: 'secret',
    locale: () => 'pt-BR',
    engineStatus: status.mockResolvedValue('running'),
    fetch: fetchStub,
  });
}

describe('API adapter', () => {
  it('sends the bearer token and Accept-Language from the locale state', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json(info));

    await client(fetchStub).get('/v1/info');

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:5000/v1/info');
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({
      Authorization: 'Bearer secret',
      'Accept-Language': 'pt-BR',
    });
  });

  it('names the application in the IAN-Client header when it has a version', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json(info));
    const api = createApiClient({
      baseUrl: 'http://127.0.0.1:5000',
      token: 'secret',
      locale: () => 'en',
      client: 'desktop/1.2.3',
      engineStatus: vi.fn().mockResolvedValue('running'),
      fetch: fetchStub,
    });

    await api.get('/v1/info');

    const [, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({ 'IAN-Client': 'desktop/1.2.3' });
  });

  it('reconnects once after a network error and keeps the new address', async () => {
    const fetchStub = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockImplementation(() => Promise.resolve(json(info)));
    const reconnect = vi
      .fn()
      .mockResolvedValue({ baseUrl: 'http://127.0.0.1:6000', token: 'new' });
    const status = vi.fn().mockResolvedValue('running');
    const api = createApiClient({
      baseUrl: 'http://127.0.0.1:5000',
      token: 'old',
      locale: () => 'en',
      reconnect,
      engineStatus: status,
      fetch: fetchStub,
    });

    await api.get('/v1/info');
    await api.get('/v1/info');

    expect(reconnect).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
    const calls = fetchStub.mock.calls as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual([
      'http://127.0.0.1:5000/v1/info',
      'http://127.0.0.1:6000/v1/info',
      'http://127.0.0.1:6000/v1/info',
    ]);
    expect(calls[2]![1].headers).toMatchObject({
      Authorization: 'Bearer new',
    });
  });

  it('reports the engine state when the reconnect finds no engine', async () => {
    const failing = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const api = createApiClient({
      baseUrl: 'http://127.0.0.1:5000',
      token: 't',
      locale: () => 'en',
      reconnect: vi.fn().mockResolvedValue(null),
      engineStatus: vi.fn().mockResolvedValue('running'),
      fetch: failing,
    });

    await expect(api.get('/v1/info')).rejects.toMatchObject({
      kind: 'unreachable',
    });
    expect(failing).toHaveBeenCalledOnce();
  });

  it('substitutes path parameters, URL-encoded', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json({}));

    await client(fetchStub).get('/v1/watchlists/{watchlist_id}', {
      path: { watchlist_id: 'a b/c' },
    });

    expect(fetchStub.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:5000/v1/watchlists/a%20b%2Fc',
    );
  });

  it('sends query parameters and omits undefined ones', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json({}));

    await client(fetchStub).get('/v1/runs', {
      query: {
        ticker: 'MSFT',
        method_id: undefined,
        limit: 50,
        offset: 0,
      },
    });

    expect(fetchStub.mock.calls[0]?.[0]).toBe(
      'http://127.0.0.1:5000/v1/runs?ticker=MSFT&limit=50&offset=0',
    );
  });

  it('adds no question mark when every query parameter is undefined', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json({}));

    await client(fetchStub).get('/v1/runs', { query: { ticker: undefined } });

    expect(fetchStub.mock.calls[0]?.[0]).toBe('http://127.0.0.1:5000/v1/runs');
  });

  it('returns the data with the response Content-Language', async () => {
    const fetchStub = vi
      .fn()
      .mockResolvedValue(json(info, { headers: { 'Content-Language': 'en' } }));

    const result = await client(fetchStub).get('/v1/info');

    expect(result).toEqual({
      data: info,
      contentLanguage: 'en',
      status: 200,
    });
  });

  it('returns no language when the response has no Content-Language', async () => {
    const result = await client(vi.fn().mockResolvedValue(json(info))).get(
      '/v1/info',
    );

    expect(result.contentLanguage).toBeNull();
  });

  it('maps a network error to engine_exited when the engine has exited', async () => {
    const status = vi.fn().mockResolvedValue('exited');
    const failing = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const api = createApiClient({
      baseUrl: 'http://127.0.0.1:5000',
      token: 't',
      locale: () => 'en',
      engineStatus: status,
      fetch: failing,
    });

    await expect(api.get('/v1/info')).rejects.toMatchObject({
      kind: 'engine_exited',
    });
    expect(status).toHaveBeenCalledTimes(1);
  });

  it('maps a network error to unreachable when the engine is still running', async () => {
    const failing = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(client(failing).get('/v1/info')).rejects.toMatchObject({
      kind: 'unreachable',
    });
  });

  it('carries the envelope reason and Content-Language on a failure, without asking for the engine status', async () => {
    const status = vi.fn().mockResolvedValue('running');
    const fetchStub = vi
      .fn()
      .mockResolvedValue(
        json(
          { reason_code: 'watchlist_not_found', reason: 'No such watchlist.' },
          { status: 404, headers: { 'Content-Language': 'en-CA' } },
        ),
      );

    const error = await client(fetchStub, status)
      .get('/v1/info')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: 'failure',
      status: 404,
      reasonCode: 'watchlist_not_found',
      reason: 'No such watchlist.',
      contentLanguage: 'en-CA',
    });
    expect(status).not.toHaveBeenCalled();
  });

  it('leaves the fields null when the failure body is not an envelope', async () => {
    const fetchStub = vi
      .fn()
      .mockResolvedValue(new Response('not json', { status: 500 }));

    const error = await client(fetchStub)
      .get('/v1/info')
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: 'failure',
      reasonCode: null,
      reason: null,
      contentLanguage: null,
    });
  });

  it('sends POST with a JSON body, the content type and the 201 status', async () => {
    const created = { watchlist_id: 'w1' };
    const fetchStub = vi.fn().mockResolvedValue(json(created, { status: 201 }));

    const result = await client(fetchStub).post('/v1/watchlists', {
      body: { name: ' Core ' },
    });

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:5000/v1/watchlists');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      Authorization: 'Bearer secret',
      'Accept-Language': 'pt-BR',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body as string)).toEqual({ name: ' Core ' });
    expect(result.status).toBe(201);
    expect(result.data).toEqual(created);
  });

  it('sends PATCH with its path parameter and body', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json({}));

    await client(fetchStub).patch('/v1/watchlists/{watchlist_id}', {
      path: { watchlist_id: 'a b' },
      body: { name: 'New' },
    });

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:5000/v1/watchlists/a%20b');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'New' });
  });

  it('sends DELETE with no body and no content type', async () => {
    const fetchStub = vi.fn().mockResolvedValue(json({}));

    await client(fetchStub).delete(
      '/v1/watchlists/{watchlist_id}/entries/{entry_id}',
      { path: { watchlist_id: 'w', entry_id: 'e3' } },
    );

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:5000/v1/watchlists/w/entries/e3');
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({
      Authorization: 'Bearer secret',
      'Accept-Language': 'pt-BR',
    });
  });

  it("keeps a failure's reason code, reason, errors and language", async () => {
    const errors = [{ message: 'Bad.', parameters: ['name'] }];
    const fetchStub = vi
      .fn()
      .mockResolvedValue(
        json(
          { reason_code: 'invalid_parameter', reason: 'Bad name.', errors },
          { status: 400, headers: { 'Content-Language': 'en' } },
        ),
      );

    const error = await client(fetchStub)
      .post('/v1/watchlists', { body: { name: '' } })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: 'failure',
      status: 400,
      reasonCode: 'invalid_parameter',
      reason: 'Bad name.',
      contentLanguage: 'en',
      errors,
    });
  });

  it('keeps the unreadable entry of a stored_selection_unreadable failure', async () => {
    const unreadable = {
      entry_id: 'e1000000-0000-4000-8000-000000000002',
      entry_number: 2,
      ticker: 'ACME',
      method_id: 'retired_method',
      reason: 'Entry 2 was saved by a different version and cannot be read.',
    };
    const fetchStub = vi.fn().mockResolvedValue(
      json(
        {
          reason_code: 'stored_selection_unreadable',
          reason: unreadable.reason,
          unreadable,
        },
        { status: 409 },
      ),
    );

    const error = await client(fetchStub)
      .get('/v1/watchlists/{watchlist_id}', { path: { watchlist_id: 'w' } })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).unreadable).toEqual(unreadable);
  });

  it('has no unreadable entry when the envelope has none, or a malformed one', async () => {
    for (const unreadable of [null, undefined, { ticker: 'ACME' }, 'x']) {
      const fetchStub = vi.fn().mockResolvedValue(
        json(
          {
            reason_code: 'stored_selection_unreadable',
            reason: 'r',
            unreadable,
          },
          { status: 409 },
        ),
      );
      const error = await client(fetchStub)
        .get('/v1/watchlists/{watchlist_id}', { path: { watchlist_id: 'w' } })
        .catch((e: unknown) => e);
      expect((error as ApiError).unreadable).toBeNull();
    }
  });
});

// D282: every failure status the vendored description documents is answered
// with a failure document, and the adapter reads each as one.
describe('every documented failure status', () => {
  const description = JSON.parse(
    readFileSync('vendor/ian/openapi.json', 'utf8'),
  ) as {
    paths: Record<
      string,
      Record<string, { responses?: Record<string, { content?: unknown }> }>
    >;
  };
  const failures = Object.values(description.paths)
    .flatMap((operations) => Object.values(operations))
    .flatMap((operation) => Object.entries(operation.responses ?? {}))
    .filter(([status]) => Number(status) >= 400);
  const statuses = new Set(failures.map(([status]) => Number(status)));

  it('documents each as a failure envelope, for the statuses tested here', () => {
    expect(
      failures.filter(
        ([, response]) =>
          !JSON.stringify(response.content).includes('FailureEnvelope'),
      ),
    ).toEqual([]);
    expect([...statuses].sort()).toEqual([
      400, 401, 403, 404, 405, 409, 429, 500, 502, 503,
    ]);
  });

  it.each([...statuses].sort())(
    'reads a %i as a failure document',
    async (status) => {
      const fetchStub = vi
        .fn()
        .mockResolvedValue(
          json(
            { reason_code: 'provider_unreachable', reason: 'No answer.' },
            { status, headers: { 'Content-Language': 'en' } },
          ),
        );

      const error = await client(fetchStub)
        .get('/v1/info')
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        kind: 'failure',
        status,
        reasonCode: 'provider_unreachable',
        reason: 'No answer.',
        contentLanguage: 'en',
      });
    },
  );
});
