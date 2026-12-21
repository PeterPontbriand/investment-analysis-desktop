import { inject, shallowRef, type InjectionKey, type Ref } from 'vue';
import type { MessageKey } from '../i18n/index.ts';
import type { EngineSetup, Platform, SetupFailure } from '../platform/index.ts';
import { appVersion } from '../appVersion.ts';
import { ApiError, createApiClient, type ApiClient } from './client.ts';
import { createEngineCare, type EngineCareState } from './engineCare.ts';
import { createCompanyAbout, type CompanyAboutCache } from './companyAbout.ts';
import { connectionMessage } from './engineState.ts';
import { createDatabase, type Database } from './database.ts';
import { createInfoCache, type InfoCache } from './info.ts';
import { createSecIdentity, type SecIdentity } from './secIdentity.ts';
import { createWorkspace, type Workspace } from './workspace.ts';
import {
  createFollower,
  lookUpWatchlistName,
  type Follower,
} from './refreshes.ts';
import { setWorkspace, workspace as chosenWorkspace } from '../preferences.ts';
import { createTerms, type Terms } from './terms.ts';
import {
  createTickerIdentities,
  type TickerIdentities,
} from './tickerIdentities.ts';

export type EngineState =
  | { kind: 'pending' }
  | { kind: 'ready' }
  // The person stopped the engine from the Engine panel (D582): no screen
  // reads it until the person starts it again.
  | { kind: 'stopped' }
  // The engine is not usable: an engine state, or no engine in a browser build.
  | { kind: 'not_ready'; key: MessageKey };

// What the setup screen shows, if anything: why the installed engine cannot be
// used (D550), with the minimum version and the version found.
export type SetupView =
  | { kind: 'none' }
  | {
      kind: 'failed';
      failure: SetupFailure;
      minimum: string | null;
      installed: string | null;
    };

// How often the setup state is read while the engine is not connected.
export const setupPollInterval = 500;

export type Engine = {
  state: Ref<EngineState>;
  setup: Ref<SetupView>;
  // Starts the launch again after a failed setup.
  retry(): Promise<void>;
  // Starts the suite installer, or opens its download page when it cannot be
  // found or started (D551).
  openInstaller(): Promise<void>;
  // True when the engine is the shared service, which goes on running after
  // the application closes (D534).
  keepsRunning: Ref<boolean>;
  // The shared client, once the connection is ready; rejects when it is not.
  client(): Promise<ApiClient>;
  terms: Terms;
  platform: Platform;
  // The engine information, loaded once per connection beside the follower (D242).
  info: InfoCache;
  // The one follower of a refresh job (D198).
  follower: Follower;
  // The profile and run-identity caches behind ticker details (D294).
  identities: TickerIdentities;
  // The stored company details of a ticker (D417).
  companyAbout: CompanyAboutCache;
  // The SEC identity, kept by the engine alone (D341, D451).
  secIdentity: SecIdentity;
  // The active workspace (D455).
  workspace: Workspace;
  // The user's data: its status, backups, upgrade, restore and removal (D475).
  database: Database;
  // The care of the engine service (D536 to D539); null in a build without the
  // shell's commands, and when the engine is not the shared service.
  care: EngineCareState | null;
};

export const engineKey: InjectionKey<Engine> = Symbol('engine');

// The engine connection and API client are made once, when the application
// starts, and shared by every screen.
export function viewOf(setup: EngineSetup): SetupView {
  if (setup.state === 'failed')
    return {
      kind: 'failed',
      failure: setup.failure,
      minimum: setup.pinVersion,
      installed: setup.installedVersion,
    };
  return { kind: 'none' };
}

// The suite's download page, opened when the suite installer cannot be found
// or started (D551).
export const suiteDownloadPage =
  'https://peterpontbriand.github.io/investment-analysis-suite/';

// The workspace the application worked in before it closed, and the way to
// keep a new choice (D514).
export type WorkspaceChoice = {
  chosen: string | null;
  choose: (name: string | null) => void;
};

export function createEngine(
  platform: Platform,
  locale: () => string,
  workspaceChoice: WorkspaceChoice = {
    chosen: chosenWorkspace.value,
    choose: setWorkspace,
  },
): Engine {
  const state = shallowRef<EngineState>({ kind: 'pending' });
  const setup = shallowRef<SetupView>({ kind: 'none' });
  const keepsRunning = shallowRef(false);
  // True while the person has stopped or restarts the engine: a request that
  // cannot reach it must not start it again (D582).
  let holdReconnect = false;
  // The setup state is read while the connection is pending: the engine's
  // installation, and then its start, take a while.
  let connecting = true;
  async function poll(): Promise<void> {
    while (connecting) {
      try {
        setup.value = viewOf(await platform.engineSetup());
      } catch {
        // The next read asks again.
      }
      if (!connecting) return;
      await new Promise((resolve) => setTimeout(resolve, setupPollInterval));
    }
  }
  void poll();
  // The workspace's reader and the missing-workspace report exist before the
  // connection does.
  const headerSink: {
    header: () => string | null;
    missing: (name: string) => void;
    upgradeRequired: () => void;
  } = {
    header: () => null,
    missing: () => {},
    upgradeRequired: () => {},
  };
  const connected = platform.engineConnection().then((connection) => {
    connecting = false;
    setup.value = { kind: 'none' };
    if (connection.state !== 'ready') {
      state.value = { kind: 'not_ready', key: connectionMessage(connection) };
      throw new ApiError('unreachable');
    }
    state.value = { kind: 'ready' };
    keepsRunning.value = connection.keepsRunning;
    return createApiClient({
      baseUrl: connection.baseUrl,
      token: connection.token,
      locale,
      client: appVersion === '' ? undefined : `desktop/${appVersion}`,
      reconnect: async () => {
        if (holdReconnect) return null;
        const renewed = await platform.reconnectEngine();
        return renewed.state === 'ready'
          ? { baseUrl: renewed.baseUrl, token: renewed.token }
          : null;
      },
      engineStatus: () => platform.engineStatus(),
      workspace: () => headerSink.header(),
      onWorkspaceMissing: (name) => headerSink.missing(name),
      onUpgradeRequired: () => headerSink.upgradeRequired(),
    });
  });
  // Callers handle a rejection; this keeps an unused connection quiet.
  connected.catch(() => {});
  const client = () => connected;
  const info = createInfoCache(client);
  const identities = createTickerIdentities(client);
  const companyAbout = createCompanyAbout(client);
  const secIdentity = createSecIdentity(client);
  // A switch drops what the old workspace's screens cached (D457).
  const workspace = createWorkspace(
    client,
    workspaceChoice.chosen,
    workspaceChoice.choose,
    () => {
      identities.clearProfiles();
      companyAbout.clear();
      void info.reload().catch(() => {});
    },
  );
  headerSink.header = workspace.header;
  headerSink.missing = workspace.missing;
  // A change of the data (an update, a restore, a removal) drops what the
  // screens cached and reads again what depends on the data (D457, D481).
  const database = createDatabase(client, () => {
    identities.clearProfiles();
    companyAbout.clear();
    void info
      .reload()
      .then(() => {
        if (info.supportsWorkspaces.value !== true) return;
        void workspace.load().catch(() => {});
        void secIdentity.load().catch(() => {});
      })
      .catch(() => {});
    void follower.discover();
  });
  // A request that finds the data needs its update reads the status again, so
  // the update screen shows (D475).
  headerSink.upgradeRequired = () => {
    if (!database.upgradeNeeded.value) void database.load().catch(() => {});
  };
  const follower = createFollower(
    client,
    (watchlistId) => lookUpWatchlistName(client, watchlistId),
    // A refresh can store or change profiles (D294).
    () => identities.clearProfiles(),
  );
  // What the screens and the application read once the data is usable: the
  // workspace, the SEC identity and a refresh already running (D245).
  function startServices(): void {
    if (info.supportsWorkspaces.value === true) {
      void workspace.load().catch(() => {});
      void secIdentity.load().catch(() => {});
    }
    void follower.discover();
  }
  // When the engine is ready: its information, then the status of the data
  // alone, because a request sent while the data needs its update can fail in
  // ways that hide the update screen (D475). Only then the rest.
  void connected.then(
    async () => {
      try {
        await info.load();
        // An engine without the database operations answers 404 and has none.
        await database.load();
      } catch {
        // The screens show their own failure.
      }
      database.checked.value = true;
      if (!database.upgradeNeeded.value) startServices();
    },
    () => {},
  );
  // The care of the engine service, where the shell offers it and the engine
  // is the shared service. The connection decides which; the panel reads it
  // when the engine is ready.
  const care =
    platform.care === undefined
      ? null
      : createEngineCare({
          client,
          platform: platform.care,
          hold: (held) => {
            holdReconnect = held;
          },
          setState: (next) => {
            state.value = { kind: next };
            // The refresh that was running is not known to run any more.
            follower.forget();
          },
          ready: () => {
            state.value = { kind: 'ready' };
            void info.reload().catch(() => {});
            void follower.discover();
          },
        });
  return {
    state,
    setup,
    retry: () => platform.retryEngine(),
    openInstaller: async () => {
      if (!(await platform.openInstaller()))
        await platform.openExternal(suiteDownloadPage);
    },
    keepsRunning,
    client,
    terms: createTerms(client, locale),
    platform,
    info,
    follower,
    identities,
    companyAbout,
    secIdentity,
    workspace,
    database,
    care,
  };
}

export function useEngine(): Engine {
  const engine = inject(engineKey, null);
  if (!engine) throw new Error('The engine was not provided to the app.');
  return engine;
}

// The shared client, once the connection is ready.
export function useApi(): () => Promise<ApiClient> {
  return useEngine().client;
}
