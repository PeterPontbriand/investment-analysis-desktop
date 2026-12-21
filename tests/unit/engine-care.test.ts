import { describe, expect, it, vi } from 'vitest';
import { ApiError, type ApiClient } from '../../src/api/client.ts';
import {
  createEngineCare,
  grantableScopes,
  scopesAfterChange,
  type EngineControl,
} from '../../src/api/engineCare.ts';
import { parseEngineCare } from '../../src/platform/tauri.ts';
import type { EngineConnection } from '../../src/platform/types.ts';

const ready: EngineConnection = {
  state: 'ready',
  baseUrl: 'http://127.0.0.1:1',
  token: 't',
  keepsRunning: true,
};

function control(
  api: Partial<Record<'get' | 'post' | 'patch' | 'delete', unknown>>,
  start: () => Promise<EngineConnection> = () => Promise.resolve(ready),
) {
  const events: string[] = [];
  const platform = {
    read: vi.fn(() => Promise.resolve({ loginStart: true, clientId: 'own' })),
    setLoginStart: vi.fn((enabled: boolean) =>
      Promise.resolve({ loginStart: enabled, clientId: 'own' }),
    ),
    makeReport: vi.fn(() => Promise.resolve('/logs/report.json')),
    reveal: vi.fn(() => Promise.resolve()),
    start: vi.fn(start),
  };
  const engineControl: EngineControl = {
    client: () => Promise.resolve(api as unknown as ApiClient),
    platform,
    hold: (held) => events.push(`hold:${held}`),
    setState: (state) => events.push(`state:${state}`),
    ready: () => events.push('ready'),
  };
  return { care: createEngineCare(engineControl), events, platform };
}

const busy = new ApiError('failure', {
  status: 409,
  reasonCode: 'operation_in_progress',
});

describe('the permissions after a change', () => {
  it('always keeps read, the chosen ones and the admin permissions held', () => {
    expect(scopesAfterChange(['read', 'analyze'], ['edit'])).toEqual([
      'read',
      'edit',
    ]);
    expect(
      scopesAfterChange(['read', 'admin', 'engine_admin'], ['analyze']),
    ).toEqual(['read', 'analyze', 'admin', 'engine_admin']);
    expect(scopesAfterChange(['analyze'], [])).toEqual(['read']);
  });

  it('offers only read, analyze and edit', () => {
    expect([...grantableScopes]).toEqual(['read', 'analyze', 'edit']);
  });
});

describe('stopping and restarting the engine', () => {
  it('holds reconnection, asks for a stop and shows the stopped state', async () => {
    const post = vi.fn(() => Promise.resolve({ data: {} }));
    const { care, events } = control({ post });

    expect(await care.stop(true)).toBe('stopped');

    expect(post).toHaveBeenCalledWith('/v1/service/stop', {
      body: { when_idle: true },
    });
    expect(events).toEqual(['hold:true', 'state:stopped']);
  });

  it('answers busy and releases the hold when a refresh runs', async () => {
    const post = vi.fn(() => Promise.reject(busy));
    const { care, events } = control({ post });

    expect(await care.stop(true)).toBe('busy');
    expect(await care.restart(true)).toBe('busy');

    expect(events).toEqual([
      'hold:true',
      'hold:false',
      'hold:true',
      'hold:false',
    ]);
  });

  it('rethrows any other failure and releases the hold', async () => {
    const post = vi.fn(() => Promise.reject(new ApiError('unreachable')));
    const { care, events } = control({ post });

    await expect(care.stop(false)).rejects.toBeInstanceOf(ApiError);
    expect(events).toEqual(['hold:true', 'hold:false']);
  });

  it('restarts through the shell and tells the screens to read again', async () => {
    const post = vi.fn(() => Promise.resolve({ data: {} }));
    const { care, events, platform } = control({ post });

    expect(await care.restart(false)).toBe('restarted');

    expect(post).toHaveBeenCalledWith('/v1/service/stop', {
      body: { when_idle: false },
    });
    expect(platform.start).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      'hold:true',
      'state:pending',
      'hold:false',
      'ready',
    ]);
  });

  it('stays stopped when the shell cannot start the engine', async () => {
    const post = vi.fn(() => Promise.resolve({ data: {} }));
    const { care, events } = control({ post }, () =>
      Promise.resolve({ state: 'timed_out' }),
    );
    await care.stop(true);

    await expect(care.start()).rejects.toBeInstanceOf(ApiError);

    expect(events).toEqual(['hold:true', 'state:stopped', 'state:stopped']);
  });
});

describe('the status and the connected applications', () => {
  const own = { client_id: 'own', scopes: ['read'] };
  const other = { client_id: 'other', scopes: ['read', 'admin'] };

  it('reads the status, the applications and the shell together', async () => {
    const get = vi.fn((path: string) =>
      Promise.resolve({
        data:
          path === '/v1/service'
            ? { engine_version: '0.2.0a15' }
            : { clients: [own, other] },
      }),
    );
    const { care } = control({ get });

    await care.load();

    expect(care.status.value).toEqual({ engine_version: '0.2.0a15' });
    expect(care.clients.value).toEqual([own, other]);
    expect(care.care.value).toEqual({ loginStart: true, clientId: 'own' });
  });

  it('sends the new permissions and reads the list again', async () => {
    const patch = vi.fn(() => Promise.resolve({ data: other }));
    const get = vi.fn(() => Promise.resolve({ data: { clients: [own] } }));
    const { care } = control({ patch, get });

    await care.changeScopes('other', ['read', 'edit']);

    expect(patch).toHaveBeenCalledWith('/v1/clients/{client_id}', {
      path: { client_id: 'other' },
      body: { scopes: ['read', 'edit'] },
    });
    expect(care.clients.value).toEqual([own]);
  });

  it('removes an application and reads the list again', async () => {
    const del = vi.fn(() => Promise.resolve({ data: other }));
    const get = vi.fn(() => Promise.resolve({ data: { clients: [own] } }));
    const { care } = control({ delete: del, get });

    await care.removeClient('other');

    expect(del).toHaveBeenCalledWith('/v1/clients/{client_id}', {
      path: { client_id: 'other' },
    });
    expect(care.clients.value).toEqual([own]);
  });

  it('turns the start at login on and off through the shell', async () => {
    const { care, platform } = control({});

    await care.setLoginStart(false);

    expect(platform.setLoginStart).toHaveBeenCalledWith(false);
    expect(care.care.value).toEqual({ loginStart: false, clientId: 'own' });
  });
});

describe("the shell's care document", () => {
  it('is read into the start at login and the client ID', () => {
    expect(parseEngineCare({ login_start: false, client_id: null })).toEqual({
      loginStart: false,
      clientId: null,
    });
  });
});
