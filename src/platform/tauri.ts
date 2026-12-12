import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl } from '@tauri-apps/plugin-opener';
import {
  setupSteps,
  type EngineConnection,
  type EngineSetup,
  type EngineStatus,
  type Platform,
  type SetupFailure,
  type SetupStep,
} from './types.ts';

type RawConnection =
  | { state: 'ready'; base_url: string; token: string; keeps_running?: boolean }
  | { state: 'launch_failed'; reason_code: string | null }
  | { state: 'not_found' | 'timed_out' };

type RawSetup = {
  state: 'idle' | 'installing' | 'waiting' | 'failed';
  step?: string;
  case?: string;
  repair?: boolean;
  pin_version: string;
};

const failures: readonly SetupFailure[] = [
  'offline',
  'check_failed',
  'would_not_start',
];

// Reads the setup document; anything it does not recognise is "would not
// start", which offers a repair.
export function parseEngineSetup(raw: RawSetup): EngineSetup {
  const common = {
    pinVersion: raw.pin_version === '' ? null : raw.pin_version,
  };
  if (raw.state === 'installing') {
    const step = setupSteps.find((known) => known === raw.step);
    return { ...common, state: 'installing', step: step ?? setupSteps[0] };
  }
  if (raw.state === 'waiting') return { ...common, state: 'waiting' };
  if (raw.state === 'failed') {
    const failure: SetupFailure =
      failures.find((known) => known === raw.case) ?? 'would_not_start';
    return { ...common, state: 'failed', failure, repair: raw.repair === true };
  }
  return { ...common, state: 'idle' };
}

export type { SetupStep };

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
    repairEngine: () => invoke<void>('engine_repair'),
    updateEngineNow: () => invoke<void>('engine_update_now'),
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
  };
}
