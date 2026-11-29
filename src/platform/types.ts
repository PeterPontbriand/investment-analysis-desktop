// What the rest of the application may ask of the host it runs in: the desktop
// shell, or a plain browser. Only this module imports @tauri-apps/*.

export type EngineConnection =
  | { state: 'ready'; baseUrl: string; token: string }
  | { state: 'not_found' }
  | { state: 'launch_failed'; reasonCode: string | null }
  | { state: 'timed_out' }
  // A browser build opened without an engine fragment (D70); not an engine state.
  | { state: 'no_engine' };

export type EngineStatus = 'running' | 'exited';

// The steps of installing the managed engine, in order.
export const setupSteps = ['connection', 'python', 'engine', 'verify'] as const;
export type SetupStep = (typeof setupSteps)[number];

// Why the setup failed: no connection, a download that failed its check, or an
// engine that will not start.
export type SetupFailure = 'offline' | 'check_failed' | 'would_not_start';

// Where the managed engine's installation stands. `pinVersion` is the engine
// version this application installs; `managed` is true while the running
// engine is the one the application installed.
export type EngineSetup = { pinVersion: string | null; managed: boolean } & (
  | { state: 'idle' }
  | { state: 'installing'; step: SetupStep }
  | { state: 'failed'; failure: SetupFailure; repair: boolean }
);

export interface Platform {
  engineConnection(): Promise<EngineConnection>;
  engineStatus(): Promise<EngineStatus>;
  // The managed engine's setup state; a browser build reports idle.
  engineSetup(): Promise<EngineSetup>;
  // Starts the launch again after a failed setup.
  retryEngine(): Promise<void>;
  // Reinstalls the managed engine from the pin, keeping the user's data.
  repairEngine(): Promise<void>;
  setWindowTitle(title: string): Promise<void>;
  // Calls the handler when the user asks to close the window; it returns true
  // to keep the window open, and the application closes it later with
  // closeWindow (D255). A browser has no such request.
  onCloseRequested(handler: () => boolean): void;
  closeWindow(): Promise<void>;
  // Opens an https: address in the user's browser (D368).
  openExternal(url: string): Promise<void>;
}
