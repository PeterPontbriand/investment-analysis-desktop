// What the rest of the application may ask of the host it runs in: the desktop
// shell, or a plain browser. Only this module imports @tauri-apps/*.

export type EngineConnection =
  // keepsRunning is true for the shared engine service, which goes on running
  // when the application closes (D534); false for an engine the application
  // started as its own child.
  | { state: 'ready'; baseUrl: string; token: string; keepsRunning: boolean }
  | { state: 'not_found' }
  | { state: 'launch_failed'; reasonCode: string | null }
  | { state: 'timed_out' }
  // A browser build opened without an engine fragment (D70); not an engine state.
  | { state: 'no_engine' };

export type EngineStatus = 'running' | 'exited';

// Why the installed engine cannot be used (D550): the suite installer has not
// installed it, it is older than this application needs, or it did not start.
export type SetupFailure = 'not_installed' | 'too_old' | 'would_not_start';

// Where finding the installed engine stands. `pinVersion` is the oldest engine
// version this application works with (D529). `installedVersion` is the
// version found when the engine is too old and the version is known.
export type EngineSetup = { pinVersion: string | null } & (
  | { state: 'idle' }
  | {
      state: 'failed';
      failure: SetupFailure;
      installedVersion: string | null;
    }
);

// What the Engine panel reads through the shell: whether the engine starts at
// login, and the ID this application registered under (D581).
export type EngineCare = { loginStart: boolean; clientId: string | null };

// The care of the engine service that only the desktop shell can give: the
// service's own commands (D581). A browser build has none.
export interface EngineCarePlatform {
  read(): Promise<EngineCare>;
  setLoginStart(enabled: boolean): Promise<EngineCare>;
  // Makes the diagnostic report and answers the path of the file (D537).
  makeReport(): Promise<string>;
  // Shows a file in the folder that holds it, with the file selected.
  reveal(path: string): Promise<void>;
  // Starts the service again after the person stopped it, and answers the
  // new connection (D582).
  start(): Promise<EngineConnection>;
}

export interface Platform {
  engineConnection(): Promise<EngineConnection>;
  engineStatus(): Promise<EngineStatus>;
  // The state of finding the installed engine; a browser build reports idle.
  engineSetup(): Promise<EngineSetup>;
  // Starts the launch again after a failed setup.
  retryEngine(): Promise<void>;
  // Starts the suite installer; false when it cannot be found or started, and
  // the caller then opens the download page (D551).
  openInstaller(): Promise<boolean>;
  // Connects again after a request could not reach the engine service, which
  // may have restarted on another port (D531).
  reconnectEngine(): Promise<EngineConnection>;
  setWindowTitle(title: string): Promise<void>;
  // Calls the handler when the user asks to close the window; it returns true
  // to keep the window open, and the application closes it later with
  // closeWindow (D255). A browser has no such request.
  onCloseRequested(handler: () => boolean): void;
  closeWindow(): Promise<void>;
  // Opens an https: address in the user's browser (D368).
  openExternal(url: string): Promise<void>;
  // Present in the desktop shell only.
  care?: EngineCarePlatform;
}
