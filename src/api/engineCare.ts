import { shallowRef, type ShallowRef } from 'vue';
import { ApiError, type ApiClient } from './client.ts';
import type { components } from './schema.ts';
import type {
  EngineCare,
  EngineCarePlatform,
  EngineConnection,
} from '../platform/types.ts';

export type EngineStatusDocument =
  components['schemas']['EngineStatusDocument'];
export type ClientDocument = components['schemas']['ClientDocument'];
export type Scope = components['schemas']['Scope'];

// The permissions the desktop offers for another application (D539, SC8). It
// never offers `admin` or `engine_admin`.
export const grantableScopes = ['read', 'analyze', 'edit'] as const;
export type GrantableScope = (typeof grantableScopes)[number];

const allScopes: readonly Scope[] = [
  'read',
  'analyze',
  'edit',
  'admin',
  'engine_admin',
];

// The permissions an application has after a change: the chosen ones, plus
// `read` (every other permission needs it), plus any `admin` or `engine_admin`
// it already holds, so a change never takes one away silently (D584).
export function scopesAfterChange(
  held: readonly Scope[],
  chosen: readonly GrantableScope[],
): Scope[] {
  return allScopes.filter(
    (scope) =>
      scope === 'read' ||
      chosen.includes(scope as GrantableScope) ||
      (scope !== 'analyze' && scope !== 'edit' && held.includes(scope)),
  );
}

// What the shell and the engine need from the application's connection while
// the person stops, restarts or starts the engine (D582, D583).
export type EngineControl = {
  client: () => Promise<ApiClient>;
  platform: EngineCarePlatform;
  // While held, a request that cannot reach the engine does not start it again.
  hold: (held: boolean) => void;
  // Shows what the application does while the engine is away.
  setState: (state: 'pending' | 'stopped') => void;
  // The engine answered again: the screens read it anew.
  ready: () => void;
};

export type EngineCareState = {
  status: ShallowRef<EngineStatusDocument | null>;
  clients: ShallowRef<ClientDocument[] | null>;
  care: ShallowRef<EngineCare | null>;
  // Reads the status, the applications and the shell's part again.
  load(): Promise<void>;
  setLoginStart(enabled: boolean): Promise<void>;
  makeReport(): Promise<string>;
  reveal(path: string): Promise<void>;
  // Asks the engine to stop. `whenIdle` stops only when no refresh runs or
  // waits, and `busy` says that one does (D583).
  stop(whenIdle: boolean): Promise<'stopped' | 'busy'>;
  // Stops the engine and starts it again; `busy` as for `stop`.
  restart(whenIdle: boolean): Promise<'restarted' | 'busy'>;
  start(): Promise<void>;
  removeClient(clientId: string): Promise<void>;
  changeScopes(clientId: string, scopes: Scope[]): Promise<void>;
};

function isBusy(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    error.reasonCode === 'operation_in_progress'
  );
}

// The care of the engine service that the Engine panel offers (D536 to D539):
// the engine's own status and applications through the API, and the start at
// login, the diagnostic report and the start of a stopped engine through the
// shell.
export function createEngineCare(control: EngineControl): EngineCareState {
  const status = shallowRef<EngineStatusDocument | null>(null);
  const clients = shallowRef<ClientDocument[] | null>(null);
  const care = shallowRef<EngineCare | null>(null);

  async function loadClients(): Promise<void> {
    const api = await control.client();
    clients.value = (await api.get('/v1/clients')).data.clients;
  }

  async function stop(whenIdle: boolean): Promise<'stopped' | 'busy'> {
    const api = await control.client();
    control.hold(true);
    try {
      await api.post('/v1/service/stop', { body: { when_idle: whenIdle } });
    } catch (error) {
      control.hold(false);
      if (isBusy(error)) return 'busy';
      throw error;
    }
    status.value = null;
    return 'stopped';
  }

  async function start(): Promise<void> {
    let connection: EngineConnection;
    try {
      connection = await control.platform.start();
    } catch (error) {
      control.setState('stopped');
      throw error;
    }
    if (connection.state !== 'ready') {
      control.setState('stopped');
      throw new ApiError('unreachable');
    }
    control.hold(false);
    control.ready();
  }

  return {
    status,
    clients,
    care,
    async load() {
      const api = await control.client();
      const [service, list, shell] = await Promise.all([
        api.get('/v1/service'),
        api.get('/v1/clients'),
        control.platform.read(),
      ]);
      status.value = service.data;
      clients.value = list.data.clients;
      care.value = shell;
    },
    async setLoginStart(enabled) {
      care.value = await control.platform.setLoginStart(enabled);
    },
    makeReport: () => control.platform.makeReport(),
    reveal: (path) => control.platform.reveal(path),
    async stop(whenIdle) {
      const result = await stop(whenIdle);
      if (result === 'stopped') control.setState('stopped');
      return result;
    },
    async restart(whenIdle) {
      const result = await stop(whenIdle);
      if (result === 'busy') return 'busy';
      control.setState('pending');
      await start();
      return 'restarted';
    },
    start,
    async removeClient(clientId) {
      const api = await control.client();
      await api.delete('/v1/clients/{client_id}', {
        path: { client_id: clientId },
      });
      await loadClients();
    },
    async changeScopes(clientId, scopes) {
      const api = await control.client();
      await api.patch('/v1/clients/{client_id}', {
        path: { client_id: clientId },
        body: { scopes },
      });
      await loadClients();
    },
  };
}
