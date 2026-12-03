import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../src/api/client.ts';
import { createApiClient } from '../../src/api/client.ts';
import { createSecIdentity } from '../../src/api/secIdentity.ts';
import { createWorkspace } from '../../src/api/workspace.ts';
import {
  secIdentityNone,
  secIdentityStored,
  workspaceDocument,
} from '../fixtures/api/data.ts';

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', ...headers },
  });

describe('the API client and the workspace header', () => {
  const make = (
    fetch: typeof globalThis.fetch,
    seen: (v: string | null) => void,
  ) =>
    createApiClient({
      baseUrl: 'http://engine',
      token: 't',
      locale: () => 'en',
      engineStatus: () => Promise.resolve('running'),
      onWorkspace: seen,
      fetch,
    });

  it('reports the IAN-Workspace header of every response, errors included', async () => {
    const seen = vi.fn();
    const answers = [
      json({}, { 'IAN-Workspace': 'sample' }),
      new Response('{}', { status: 409, headers: { 'IAN-Workspace': 'user' } }),
      json({}),
    ];
    const client = make(() => Promise.resolve(answers.shift()!), seen);
    await client.get('/v1/info');
    await client.get('/v1/info').catch(() => {});
    await client.get('/v1/info');
    expect(seen.mock.calls).toEqual([['sample'], ['user'], [null]]);
  });

  it('sends PUT with a JSON body', async () => {
    const fetch = vi.fn(() => Promise.resolve(json(secIdentityNone)));
    await make(fetch, () => {}).put('/v1/sec-identity', {
      body: { identity: 'A a@b.c' },
    });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(init.body).toBe('{"identity":"A a@b.c"}');
  });
});

describe('the SEC identity cache', () => {
  it('keeps what the engine answers and nothing else', async () => {
    const put = vi.fn(() =>
      Promise.resolve({ data: secIdentityStored('A a@b.c') }),
    );
    const del = vi.fn(() => Promise.resolve({ data: secIdentityNone }));
    const get = vi.fn(() => Promise.resolve({ data: secIdentityNone }));
    const client = { get, put, delete: del } as unknown as ApiClient;
    const identity = createSecIdentity(() => Promise.resolve(client));
    expect(identity.configured.value).toBeNull();
    await identity.load();
    expect(identity.configured.value).toBe(false);
    const saved = await identity.save(' A a@b.c ');
    expect(put).toHaveBeenCalledWith('/v1/sec-identity', {
      body: { identity: ' A a@b.c ' },
    });
    expect(saved.identity).toBe('A a@b.c');
    expect(identity.configured.value).toBe(true);
    await identity.clear();
    expect(identity.document.value).toEqual(secIdentityNone);
  });
});

describe('the workspace cache', () => {
  function setup(active: 'user' | 'sample') {
    let current: 'user' | 'sample' = active;
    const get = vi.fn(() =>
      Promise.resolve({ data: workspaceDocument(current) }),
    );
    const post = vi.fn(() => {
      current = 'user';
      return Promise.resolve({ data: workspaceDocument('user') });
    });
    const switched = vi.fn();
    const workspace = createWorkspace(
      () => Promise.resolve({ get, post } as unknown as ApiClient),
      switched,
    );
    return {
      workspace,
      get,
      post,
      switched,
      set: (name: 'user' | 'sample') => {
        current = name;
      },
    };
  }

  it('is unknown until read, never taken as the user’s own', async () => {
    const { workspace } = setup('sample');
    expect(workspace.active.value).toBeNull();
    await workspace.load();
    expect(workspace.active.value).toBe('sample');
  });

  it('reads again when a header names another workspace, and not when it agrees or is missing', async () => {
    const { workspace, get, set } = setup('user');
    await workspace.load();
    workspace.noteHeader('user');
    workspace.noteHeader(null);
    expect(get).toHaveBeenCalledTimes(1);
    set('sample');
    workspace.noteHeader('sample');
    await vi.waitFor(() => expect(workspace.active.value).toBe('sample'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('leaves the sample with one POST and tells the caller to drop its caches', async () => {
    const { workspace, post, switched } = setup('sample');
    await workspace.load();
    await workspace.leave();
    expect(post).toHaveBeenCalledWith('/v1/workspace', {
      body: { kind: 'user' },
    });
    expect(switched).toHaveBeenCalledTimes(1);
    expect(workspace.active.value).toBe('user');
  });

  it('reads the sample’s status, and takes an older schema as needing an update', async () => {
    const { workspace } = setup('user');
    expect(workspace.current.value).toBeNull();
    expect(workspace.sampleAvailable.value).toBeNull();
    await workspace.load();
    expect(workspace.current.value).toBe(true);
    expect(workspace.sampleAvailable.value).toBe(true);
    expect(workspace.builtOn.value).toBe('2026-11-30');
    const old = createWorkspace(
      () =>
        Promise.resolve({
          get: () =>
            Promise.resolve({ data: { schema_version: 1, active: 'user' } }),
        } as unknown as ApiClient),
      vi.fn(),
    );
    await old.load();
    expect(old.current.value).toBe(false);
    expect(old.sampleAvailable.value).toBeNull();
  });
});
