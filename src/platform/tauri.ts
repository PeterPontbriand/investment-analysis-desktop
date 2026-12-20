import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener';
import type {
  EngineCare,
  EngineConnection,
  EngineSetup,
  EngineStatus,
  Platform,
  SetupFailure,
} from './types.ts';

type RawConnection =
  | { state: 'ready'; base_url: string; token: string; keeps_running?: boolean }
  | { state: 'launch_failed'; reason_code: string | null }
  | { state: 'not_found' | 'timed_out' };

type RawSetup = {
  state: 'idle' | 'failed';
  case?: string;
  installed_version?: string | null;
  pin_version: string;
};

type RawCare = { login_start: boolean; client_id: string | null };

// Reads the care document of the shell.
export function parseEngineCare(raw: RawCare): EngineCare {
  return { loginStart: raw.login_start, clientId: raw.client_id };
}

const failures: readonly SetupFailure[] = [
  'not_installed',
  'too_old',
  'would_not_start',
];

// Reads the setup document; a failure it does not recognise is "would not
// start".
export function parseEngineSetup(raw: RawSetup): EngineSetup {
  const common = {
    pinVersion: raw.pin_version === '' ? null : raw.pin_version,
  };
  if (raw.state === 'failed') {
    const failure: SetupFailure =
      failures.find((known) => known === raw.case) ?? 'would_not_start';
    const installed = raw.installed_version;
    return {
      ...common,
      state: 'failed',
      failure,
      installedVersion:
        typeof installed === 'string' && installed !== '' ? installed : null,
    };
  }
  return { ...common, state: 'idle' };
}

// Reads the connection document of the shell.
export function parseEngineConnection(raw: RawConnection): EngineConnection {
  switch (raw.state) {
    case 'ready':
      return {
        state: 'ready',
        baseUrl: raw.base_url,
        token: raw.token,
        keepsRunning: raw.keeps_running === true,
      };
    case 'launch_failed':
      return { state: 'launch_failed', reasonCode: raw.reason_code };
    default:
      return { state: raw.state };
  }
}

export function createTauriPlatform(): Platform {
  return {
    engineConnection: async () =>
      parseEngineConnection(await invoke<RawConnection>('engine_connection')),
    engineStatus: () => invoke<EngineStatus>('engine_status'),
    engineSetup: async () =>
      parseEngineSetup(await invoke<RawSetup>('engine_setup')),
    retryEngine: () => invoke<void>('engine_retry'),
    openInstaller: () => invoke<boolean>('engine_open_installer'),
    reconnectEngine: async () =>
      parseEngineConnection(await invoke<RawConnection>('engine_reconnect')),
    setWindowTitle: (title) => getCurrentWindow().setTitle(title),
    onCloseRequested: (handler) => {
      // The handler decides before it returns, as the window API requires.
      void getCurrentWindow().onCloseRequested((event) => {
        if (handler()) event.preventDefault();
      });
    },
    closeWindow: () => getCurrentWindow().destroy(),
    openExternal: (url) => openUrl(url),
    care: {
      read: async () => parseEngineCare(await invoke<RawCare>('engine_care')),
      setLoginStart: async (enabled) =>
        parseEngineCare(
          await invoke<RawCare>('engine_set_login_start', { enabled }),
        ),
      makeReport: () => invoke<string>('engine_diagnostics'),
      reveal: (path) => revealItemInDir(path),
      start: async () =>
        parseEngineConnection(await invoke<RawConnection>('engine_start')),
    },
  };
}
