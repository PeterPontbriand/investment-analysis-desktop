import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../src/api/client.ts';
import { ApiError, createApiClient } from '../../src/api/client.ts';
import { createSecIdentity } from '../../src/api/secIdentity.ts';
import {
  createWorkspace,
  sampleWorkspaceName,
} from '../../src/api/workspace.ts';
import {
  userNone,
  userStored,
  workspacesDocument,
} from '../fixtures/api/data.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('the API client and the workspace header', () => {
  const make = (
    fetch: typeof globalThis.fetch,
    workspace: () => string | null = () => null,
    onWorkspaceMissing: (name: string) => void = () => {},
  ) =>
    createApiClient({
      baseUrl: 'http://engine',
      token: 't',
      locale: () => 'en',
      engineStatus: () => Promise.resolve('running'),
      workspace,
      onWorkspaceMissing,
      fetch,
    });
  const headersOf = (fetch: ReturnType<typeof vi.fn>, call = 0) =>
    (fetch.mock.calls[call] as unknown as [string, RequestInit])[1]
      .headers as Record<string, string>;

  it('sends the workspace in the IAN-Workspace header, and no header for the own workspace', async () => {
    const fetch = vi.fn(() => Promise.resolve(json({})));
    let name: string | null = null;
    const client = make(fetch, () => name);
    await client.get('/v1/info');
    name = 'sample';
    await client.get('/v1/info');
    expect(headersOf(fetch, 0)).not.toHaveProperty('IAN-Workspace');
    expect(headersOf(fetch, 1)['IAN-Workspace']).toBe('sample');
  });

  it('reports a workspace the engine does not have, only when a request named one', async () => {
    const missing = vi.fn();
    const answer = () =>
      Promise.resolve(
        json(
          { status: 'error', reason_code: 'workspace_not_found', reason: 'x' },
          404,
        ),
      );
    await make(answer, () => null, missing)
      .get('/v1/info')
      .catch(() => {});
    expect(missing).not.toHaveBeenCalled();
    await make(answer, () => 'sample', missing)
      .get('/v1/info')
      .catch(() => {});
    expect(missing).toHaveBeenCalledWith('sample');
  });

  it('sends PUT with a JSON body', async () => {
    const fetch = vi.fn(() => Promise.resolve(json(userNone)));
    await make(fetch).put('/v1/users/me', {
      body: { name: 'A', email: 'a@b.c' },
    });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(init.body).toBe('{"name":"A","email":"a@b.c"}');
  });
});

describe('the SEC identity cache', () => {
  it('keeps what the engine answers and nothing else', async () => {
    const put = vi.fn(() =>
      Promise.resolve({ data: userStored('A', 'a@b.c') }),
    );
    const get = vi.fn(() => Promise.resolve({ data: userNone }));
    const client = { get, put } as unknown as ApiClient;
    const identity = createSecIdentity(() => Promise.resolve(client));
    expect(identity.configured.value).toBeNull();
    await identity.load();
    expect(get).toHaveBeenCalledWith('/v1/users/me');
    expect(identity.configured.value).toBe(false);
    const saved = await identity.save(' A ', 'a@b.c');
    expect(put).toHaveBeenCalledWith('/v1/users/me', {
      body: { name: ' A ', email: 'a@b.c' },
    });
    expect(saved.name).toBe('A');
    expect(identity.configured.value).toBe(true);
  });
});

describe('the workspace cache', () => {
  function setup(chosen: string | null, samples: string[]) {
    let present = [...samples];
    const get = vi.fn(() =>
      Promise.resolve({ data: workspacesDocument(present) }),
    );
    const post = vi.fn((_path: string, request: { body: { name: string } }) => {
      present.push(request.body.name);
      return Promise.resolve({ data: {} });
    });
    const del = vi.fn((_path: string, request: { path: { name: string } }) => {
      if (!present.includes(request.path.name))
        return Promise.reject(
          new ApiError('failure', {
            status: 404,
            reasonCode: 'workspace_not_found',
          }),
        );
      present = present.filter((name) => name !== request.path.name);
      return Promise.resolve({ data: {} });
    });
    const switched = vi.fn();
    const choose = vi.fn();
    const workspace = createWorkspace(
      () => Promise.resolve({ get, post, delete: del } as unknown as ApiClient),
      chosen,
      choose,
      switched,
    );
    return { workspace, get, post, del, switched, choose };
  }

  it('is unknown until read, never taken as the user’s own', async () => {
    const { workspace } = setup(sampleWorkspaceName, [sampleWorkspaceName]);
    expect(workspace.active.value).toBeNull();
    expect(workspace.header()).toBe(sampleWorkspaceName);
    await workspace.load();
    expect(workspace.active.value).toBe('sample');
  });

  it('goes back to the own workspace when the chosen one is gone', async () => {
    const { workspace, switched, choose } = setup(sampleWorkspaceName, []);
    await workspace.load();
    expect(workspace.header()).toBeNull();
    expect(choose).toHaveBeenCalledWith(null);
    expect(switched).toHaveBeenCalledTimes(1);
    expect(workspace.active.value).toBe('user');
  });

  it('opens the sample with one POST and keeps the choice', async () => {
    const { workspace, post, del, switched, choose } = setup(null, []);
    await workspace.open();
    expect(del).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith('/v1/workspaces', {
      body: { name: sampleWorkspaceName, kind: 'sample' },
    });
    expect(choose).toHaveBeenLastCalledWith(sampleWorkspaceName);
    expect(workspace.header()).toBe(sampleWorkspaceName);
    expect(workspace.active.value).toBe('sample');
    expect(switched).toHaveBeenCalledTimes(1);
  });

  it('discards a sample that exists before it makes a fresh copy', async () => {
    const { workspace, post, del } = setup(sampleWorkspaceName, [
      sampleWorkspaceName,
    ]);
    await workspace.open();
    expect(del).toHaveBeenCalledWith('/v1/workspaces/{name}', {
      path: { name: sampleWorkspaceName },
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(workspace.header()).toBe(sampleWorkspaceName);
  });

  it('stays in the sample when the discard is refused', async () => {
    const { workspace, del, choose } = setup(sampleWorkspaceName, [
      sampleWorkspaceName,
    ]);
    del.mockRejectedValueOnce(
      new ApiError('failure', {
        status: 409,
        reasonCode: 'workspace_switch_refused',
      }),
    );
    await expect(workspace.open()).rejects.toBeInstanceOf(ApiError);
    expect(workspace.header()).toBe(sampleWorkspaceName);
    expect(choose).toHaveBeenLastCalledWith(sampleWorkspaceName);
  });

  it('leaves the sample by deleting its copy and tells the caller to drop its caches', async () => {
    const { workspace, del, switched } = setup(sampleWorkspaceName, [
      sampleWorkspaceName,
    ]);
    await workspace.load();
    await workspace.leave();
    expect(del).toHaveBeenCalledWith('/v1/workspaces/{name}', {
      path: { name: sampleWorkspaceName },
    });
    expect(switched).toHaveBeenCalledTimes(1);
    expect(workspace.header()).toBeNull();
    expect(workspace.active.value).toBe('user');
  });

  it('reads the sample’s status', async () => {
    const { workspace } = setup(null, []);
    expect(workspace.sampleAvailable.value).toBeNull();
    await workspace.load();
    expect(workspace.sampleAvailable.value).toBe(true);
    expect(workspace.builtOn.value).toBe('2026-11-30');
  });
});
