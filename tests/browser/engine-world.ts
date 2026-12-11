// A mock engine that keeps what the real one keeps between requests: the
// user's name and email, the sample workspaces and the shipped sample (GUI.5b5).
// A test changes the `World` it passes in, and the handler answers from it.
import type { components } from '../../src/api/schema.ts';
import {
  backupDocument,
  databaseStatus,
  info,
  userNone,
  userStored,
  workspacesDocument,
} from '../fixtures/api/data.ts';
import { failure, ok, type Reply } from '../fixtures/api/server.ts';
import type { Handler } from './engine-mock.ts';

type Schemas = components['schemas'];

export type World = {
  // The user's name and email; null while none is set.
  identity: { name: string; email: string } | null;
  // The names of the user's sample workspaces; the own workspace is always there.
  samples: string[];
  // Whether the engine ships a prebuilt sample (D464).
  sampleAvailable: boolean;
  // A refresh is running, so the engine refuses a workspace deletion.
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
  samples: [],
  sampleAvailable: true,
  refreshRunning: false,
  database: { state: 'ready', backups: [], upgradeFails: null },
  ...world,
});

// The localStorage entry that makes the application start in the named sample
// workspace, as it would after the person had opened it.
export const workspaceKey = 'iad.workspace';

export function engineWorld(world: World): Handler {
  const user = (): Schemas['UserDocument'] =>
    world.identity !== null
      ? userStored(world.identity.name, world.identity.email)
      : userNone;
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
    const workspaceRoute = /^\/v1\/workspaces\/([^/]+)$/.exec(url.pathname);
    switch (url.pathname) {
      case '/v1/info':
        return ok({
          ...info,
          sec_identity_configured: user().sec_identity_configured,
        });
      case '/v1/users/me':
        if (method === 'PUT') {
          const body = request.body as { name: string; email: string };
          if (body.name.trim() === 'bad')
            return failure(
              400,
              'invalid_parameter',
              'The name must not have line breaks.',
            );
          world.identity = {
            name: body.name.trim(),
            email: body.email.trim(),
          };
        }
        return ok(user());
      case '/v1/workspaces':
        if (method === 'POST') {
          const body = request.body as { name: string };
          if (!world.sampleAvailable)
            return failure(
              409,
              'sample_unavailable',
              'This engine has no sample.',
            );
          if (world.samples.includes(body.name))
            return failure(
              409,
              'workspace_name_conflict',
              'A workspace of that name exists.',
            );
          world.samples.push(body.name);
          return {
            status: 201,
            body: { schema_version: 1, name: body.name, kind: 'sample' },
            language: 'en',
          };
        }
        return ok(workspacesDocument(world.samples, world.sampleAvailable));
      default:
        if (workspaceRoute !== null && method === 'DELETE') {
          const name = decodeURIComponent(workspaceRoute[1] ?? '');
          if (!world.samples.includes(name))
            return failure(404, 'workspace_not_found', 'No such workspace.');
          if (world.refreshRunning)
            return failure(
              409,
              'workspace_switch_refused',
              'A refresh is running.',
            );
          world.samples = world.samples.filter((one) => one !== name);
          return ok({ schema_version: 1, name, kind: 'sample' });
        }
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
    // The name and the email are in the settings folder, which an erase leaves
    // alone; the sample workspaces go.
    world.samples = [];
    return ok(status());
  }
  // Every other request fails while the data needs its update (DC3).
  return undefined;
}
