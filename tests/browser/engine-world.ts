// A mock engine that keeps what the real one keeps between requests: the SEC
// identity, the active workspace and the shipped sample (GUI.5b5). A test
// changes the `World` it passes in, and the handler answers from it.
import type { components } from '../../src/api/schema.ts';
import {
  backupDocument,
  databaseStatus,
  info,
  secIdentityNone,
  secIdentityStored,
} from '../fixtures/api/data.ts';
import { failure, ok, type Reply } from '../fixtures/api/server.ts';
import type { Handler } from './engine-mock.ts';

type Schemas = components['schemas'];

export type World = {
  identity: string | null;
  workspace: 'user' | 'sample';
  // The identity the environment supplies, which is never shown.
  fromEnvironment: boolean;
  // Whether the engine ships a prebuilt sample (D464).
  sampleAvailable: boolean;
  // An older engine answers the workspace with schema version 1 (D468).
  schemaVersion: number;
  // A refresh is running, so the engine refuses a workspace switch.
  refreshRunning: boolean;
  // The user's data: its state and its backups, newest first (API.25).
  database: {
    state: Schemas['DatabaseStateName'];
    backups: Schemas['BackupDocument'][];
    // The failure code the next upgrade ends in; null when it succeeds.
    upgradeFails: Schemas['FailureReasonCode'] | null;
  };
};

export const newWorld = (world: Partial<World> = {}): World => ({
  identity: null,
  workspace: 'user',
  fromEnvironment: false,
  sampleAvailable: true,
  schemaVersion: 2,
  refreshRunning: false,
  database: { state: 'ready', backups: [], upgradeFails: null },
  ...world,
});

export function engineWorld(world: World): Handler {
  const identity = (): Schemas['SecIdentityDocument'] =>
    world.identity !== null
      ? secIdentityStored(world.identity)
      : world.fromEnvironment
        ? { ...secIdentityNone, configured: true, source: 'environment' }
        : secIdentityNone;
  return (url, request): Reply | undefined => {
    const { method } = request;
    // While the data needs its update, only the information and the database
    // operations answer (DC3).
    if (
      world.database.state === 'upgrade_required' &&
      url.pathname !== '/v1/info' &&
      !url.pathname.startsWith('/v1/database')
    )
      return failure(
        503,
        'database_upgrade_required',
        'The data needs its one-time update.',
      );
    switch (url.pathname) {
      case '/v1/info':
        return ok({
          ...info,
          sec_identity_configured: identity().configured,
          sec_identity_source: identity().source,
          workspace: world.workspace,
        });
      case '/v1/sec-identity':
        if (method === 'PUT') {
          const text = (request.body as { identity: string }).identity.trim();
          if (text === 'bad')
            return failure(
              400,
              'invalid_parameter',
              'The identity must not have line breaks.',
            );
          world.identity = text;
        }
        if (method === 'DELETE') world.identity = null;
        return ok(identity());
      case '/v1/workspace':
        if (method === 'POST') {
          const kind = (request.body as { kind: 'user' | 'sample' }).kind;
          if (world.refreshRunning)
            return failure(
              409,
              'workspace_switch_refused',
              'A refresh is running.',
            );
          if (kind === 'sample' && !world.sampleAvailable)
            return failure(
              409,
              'sample_unavailable',
              'This engine has no sample.',
            );
          world.workspace = kind;
        }
        return ok({
          schema_version: world.schemaVersion,
          active: world.workspace,
          sample: {
            available: world.sampleAvailable,
            built_on: world.sampleAvailable ? '2026-11-30' : null,
            definition_version: world.sampleAvailable ? 3 : null,
          },
        });
      default:
        return databaseReply(world, url.pathname, method, request.body);
    }
  };
}

// The newest `before_*` backups the engine keeps (DC7).
const keptAutomatic = 5;

function databaseReply(
  world: World,
  path: string,
  method: string,
  body: unknown,
): Reply | undefined {
  const database = world.database;
  const status = () => databaseStatus(database.state, database.backups.length);
  const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const refused =
    method !== 'GET' && world.refreshRunning && path !== '/v1/database/backups'
      ? failure(409, 'operation_in_progress', 'A refresh is running.')
      : null;
  if (path === '/v1/database' && method === 'GET') return ok(status());
  if (path === '/v1/database/backups' && method === 'GET')
    return ok({ schema_version: 1, backups: database.backups });
  if (path === '/v1/database/backups' && method === 'POST') {
    const backup = backupDocument('manual', now());
    database.backups = [backup, ...database.backups];
    return { status: 201, body: backup, language: 'en' };
  }
  const one = /^\/v1\/database\/backups\/([^/]+)$/.exec(path);
  if (one !== null && method === 'DELETE') {
    const id = decodeURIComponent(one[1] ?? '');
    if (!database.backups.some((backup) => backup.id === id))
      return failure(404, 'backup_not_found', 'No such backup.');
    database.backups = database.backups.filter((backup) => backup.id !== id);
    return ok({ schema_version: 1, backups: database.backups });
  }
  if (path === '/v1/database/upgrade' && method === 'POST') {
    if (refused !== null) return refused;
    if (database.upgradeFails !== null)
      return failure(500, database.upgradeFails, 'The update failed.');
    const from = status().current_revision;
    const backup = backupDocument('before_upgrade', now());
    database.backups = [backup, ...database.backups].slice(0, keptAutomatic);
    database.state = 'ready';
    return ok({
      schema_version: 1,
      outcome: 'upgraded',
      backup,
      from_revision: from,
      to_revision: status().expected_revision,
    });
  }
  if (path === '/v1/database/restore' && method === 'POST') {
    if (refused !== null) return refused;
    const id = (body as { backup_id: string }).backup_id;
    const chosen = database.backups.find((backup) => backup.id === id);
    if (chosen === undefined)
      return failure(404, 'backup_not_found', 'No such backup.');
    if (chosen.engine_version === '9.9.9')
      return failure(409, 'backup_incompatible', 'Made by a newer version.');
    database.backups = [
      backupDocument('before_restore', now()),
      ...database.backups,
    ];
    database.state = chosen.revision === '0006' ? 'upgrade_required' : 'ready';
    return ok(status());
  }
  if (path === '/v1/database/erase' && method === 'POST') {
    if (refused !== null) return refused;
    // The backups are kept unless the request asks for them to go too (DC22).
    if ((body as { delete_backups: boolean }).delete_backups)
      database.backups = [];
    database.state = 'missing';
    world.identity = null;
    world.workspace = 'user';
    return ok(status());
  }
  // Every other request fails while the data needs its update (DC3).
  return undefined;
}
