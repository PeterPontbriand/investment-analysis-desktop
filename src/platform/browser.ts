import type {
  EngineCarePlatform,
  EngineConnection,
  EngineSetup,
  EngineStatus,
  Platform,
} from './types.ts';

type Host = {
  location: Pick<Location, 'hash' | 'pathname' | 'search'>;
  history: Pick<History, 'replaceState'>;
  document: Pick<Document, 'title'>;
  // The addresses the application asked to open, which the browser tests read.
  openedExternalUrls?: string[];
  // A test stands in for finding the installed engine by setting this before
  // the application starts; a browser has none of its own.
  engineSetupScript?: {
    read(): EngineSetup;
    retry(): void;
    // True when the script starts the suite installer; false or missing makes
    // the application open the download page.
    openInstaller?(): boolean;
  };
  // A test stands in for the shared engine service by setting this before the
  // application starts: the connection then keeps running after the window
  // closes (D534).
  engineKeepsRunning?: boolean;
  // A test stands in for the desktop shell's care of the engine service by
  // setting this before the application starts; a browser has none of its own.
  engineCareScript?: EngineCarePlatform;
};

// The fragment is #engine=<base URL>&token=<token> (D58).
export function parseEngineFragment(
  hash: string,
): { baseUrl: string; token: string } | null {
  const parameters = new URLSearchParams(hash.replace(/^#/, ''));
  const engine = parameters.get('engine');
  const token = parameters.get('token');
  if (!engine || !token) return null;
  try {
    const url = new URL(engine);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return { baseUrl: url.origin, token };
  } catch {
    return null;
  }
}

// Reads the connection once and clears the fragment, so the token does not
// stay in the address bar or history.
export function createBrowserPlatform(host: Host = window): Platform {
  const parsed = parseEngineFragment(host.location.hash);
  if (host.location.hash !== '') {
    host.history.replaceState(
      null,
      '',
      `${host.location.pathname}${host.location.search}`,
    );
  }
  const connection: EngineConnection = parsed
    ? {
        state: 'ready',
        ...parsed,
        keepsRunning: host.engineKeepsRunning === true,
      }
    : { state: 'no_engine' };
  const openedExternalUrls: string[] = [];
  host.openedExternalUrls = openedExternalUrls;
  return {
    // As in the desktop shell, the connection waits while a scripted setup has
    // failed.
    engineConnection: async () => {
      while (host.engineSetupScript?.read().state === 'failed')
        await new Promise((resolve) => setTimeout(resolve, 50));
      return connection;
    },
    // A browser cannot see the engine's process.
    engineStatus: (): Promise<EngineStatus> => Promise.resolve('running'),
    engineSetup: (): Promise<EngineSetup> =>
      Promise.resolve(
        host.engineSetupScript?.read() ?? {
          state: 'idle',
          pinVersion: null,
        },
      ),
    retryEngine: () => {
      host.engineSetupScript?.retry();
      return Promise.resolve();
    },
    openInstaller: () =>
      Promise.resolve(host.engineSetupScript?.openInstaller?.() === true),
    // A browser build has one fixed connection: the same one again.
    reconnectEngine: () => Promise.resolve(connection),
    setWindowTitle: (title) => {
      host.document.title = title;
      return Promise.resolve();
    },
    // A browser tab is closed by the browser, not by the application.
    onCloseRequested: () => {},
    closeWindow: () => Promise.resolve(),
    // A browser build records the address and opens nothing (D368).
    openExternal: (url) => {
      openedExternalUrls.push(url);
      return Promise.resolve();
    },
    care: host.engineCareScript,
  };
}
