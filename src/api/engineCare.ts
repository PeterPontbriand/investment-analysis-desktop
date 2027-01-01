import { ApiError } from './client.ts';
import type {
  EngineCarePlatform,
  EngineConnection,
} from '../platform/types.ts';

// What the shell and the engine need from the application's connection to start
// a stopped engine service (D582).
export type EngineControl = {
  platform: EngineCarePlatform;
  // Shows what the application does while the engine is away.
  setState: (state: 'stopped') => void;
  // The engine answered again: the screens read it anew.
  ready: () => void;
};

export type EngineCareState = {
  start(): Promise<void>;
};

// The one thing the application does to the engine service: it starts a stopped
// one. The Suite Manager holds the rest of the care of the service.
export function createEngineCare(control: EngineControl): EngineCareState {
  return {
    async start() {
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
      control.ready();
    },
  };
}
