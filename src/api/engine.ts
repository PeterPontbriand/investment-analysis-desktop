import { inject, shallowRef, type InjectionKey, type Ref } from 'vue';
import type { MessageKey } from '../i18n/index.ts';
import type {
  EngineSetup,
  Platform,
  SetupFailure,
  SetupStep,
} from '../platform/index.ts';
import { ApiError, createApiClient, type ApiClient } from './client.ts';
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
  // The engine is not usable: an engine state, or no engine in a browser build.
  | { kind: 'not_ready'; key: MessageKey };

// What the setup screen shows, if anything: the managed engine installing, or
// a failure. A running engine of another version than the pin is shown as a
// failure to start, which Repair cures (D388).
export type SetupView =
  | { kind: 'none' }
  | { kind: 'installing'; step: SetupStep }
  | { kind: 'failed'; failure: SetupFailure; repair: boolean };

// How often the setup state is read while the engine is not connected.
export const setupPollInterval = 500;

export type Engine = {
  state: Ref<EngineState>;
  setup: Ref<SetupView>;
  // Starts the launch again after a failed setup.
  retry(): Promise<void>;
  // Reinstalls the managed engine from the pin.
  repair(): Promise<void>;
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
};

export const engineKey: InjectionKey<Engine> = Symbol('engine');

// The engine connection and API client are made once, when the application
// starts, and shared by every screen.
export function viewOf(setup: EngineSetup): SetupView {
  if (setup.state === 'installing')
    return { kind: 'installing', step: setup.step };
  if (setup.state === 'failed')
    return { kind: 'failed', failure: setup.failure, repair: setup.repair };
  return { kind: 'none' };
}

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
  // True once the running engine is known to be another version than the pin.
  let mismatched = false;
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
    return createApiClient({
      baseUrl: connection.baseUrl,
      token: connection.token,
      locale,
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
      void checkVersion();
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
  // The managed engine must be the pinned version (D388): another version is
  // shown as an engine that will not start, and Repair installs the pin.
  async function checkVersion(): Promise<void> {
    try {
      const current = await platform.engineSetup();
      if (!current.managed || current.pinVersion === null) return;
      const document = await info.load();
      if (document.engine_version === current.pinVersion) return;
      mismatched = true;
      setup.value = {
        kind: 'failed',
        failure: 'would_not_start',
        repair: true,
      };
    } catch {
      // A failed read leaves the engine as it is.
    }
  }
  return {
    state,
    setup,
    retry: () => platform.retryEngine(),
    async repair() {
      await platform.repairEngine();
      // The running engine's connection belongs to the old install: start over.
      if (mismatched) globalThis.location.reload();
    },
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
