import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import { ApiError, type ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type DatabaseStatus = components['schemas']['DatabaseStatusDocument'];
export type DatabaseUpgrade = components['schemas']['DatabaseUpgradeDocument'];
export type Backup = components['schemas']['BackupDocument'];

export type Database = {
  // The engine's status of the user's data, as last read or returned by a
  // change; null until read.
  status: ShallowRef<DatabaseStatus | null>;
  // Whether the engine has the database operations (D474); null while unknown.
  // An older engine answers that there is no such endpoint.
  supported: ComputedRef<boolean | null>;
  // True once the first read of the status has ended, with an answer or a
  // failure. Screens wait for it: a request sent while the data needs its update
  // can fail in ways the update screen would not (D475).
  checked: ShallowRef<boolean>;
  // True while the data needs its one-time update (D475).
  upgradeNeeded: ComputedRef<boolean>;
  // The backups, newest first, as last read; null until read.
  backups: ShallowRef<Backup[] | null>;
  // Counts the removals of all data; a screen that keeps a latch (the first-run
  // screen) starts again when it changes (D483).
  erased: ShallowRef<number>;
  // Reads GET /v1/database again.
  load(): Promise<DatabaseStatus | null>;
  // Reads GET /v1/database/backups again.
  loadBackups(): Promise<Backup[]>;
  // Makes a backup and returns its document.
  makeBackup(): Promise<Backup>;
  // Deletes one backup, then reads the list again.
  deleteBackup(id: string): Promise<void>;
  // Backs up and upgrades the data; returns what the engine did.
  upgrade(): Promise<DatabaseUpgrade>;
  // Replaces the data with a backup of it.
  restore(id: string): Promise<DatabaseStatus>;
  // Removes all of the user's data. The backups are kept unless
  // `deleteBackups` is true, and the choice is always sent (D490).
  erase(deleteBackups: boolean): Promise<DatabaseStatus>;
};

// An engine without the database operations answers 404 or 405 for the path.
function isMissingEndpoint(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.kind === 'failure' &&
    (error.status === 404 || error.status === 405) &&
    (error.reasonCode === null || error.reasonCode === 'endpoint_not_found')
  );
}

// The one application-wide copy of the engine's database status (D475). The
// application never touches the database: it asks, and shows the answer. After
// a change of the data, `changed` drops what the screens cached (D457).
export function createDatabase(
  client: () => Promise<ApiClient>,
  changed: () => void,
): Database {
  const status = shallowRef<DatabaseStatus | null>(null);
  const backups = shallowRef<Backup[] | null>(null);
  const unsupported = shallowRef(false);
  const erased = shallowRef(0);
  const checked = shallowRef(false);
  let reading: Promise<DatabaseStatus | null> | null = null;

  function load(): Promise<DatabaseStatus | null> {
    reading ??= client()
      .then((api) => api.get('/v1/database'))
      .then((result) => {
        unsupported.value = false;
        status.value = result.data;
        return result.data;
      })
      .catch((error: unknown) => {
        if (!isMissingEndpoint(error)) throw error;
        unsupported.value = true;
        return null;
      })
      .finally(() => {
        reading = null;
        checked.value = true;
      });
    return reading;
  }

  async function loadBackups(): Promise<Backup[]> {
    const api = await client();
    const result = await api.get('/v1/database/backups');
    backups.value = result.data.backups;
    return result.data.backups;
  }

  return {
    status,
    backups,
    erased,
    checked,
    supported: computed(() =>
      unsupported.value ? false : status.value === null ? null : true,
    ),
    upgradeNeeded: computed(() => status.value?.state === 'upgrade_required'),
    load,
    loadBackups,
    async makeBackup() {
      const api = await client();
      const result = await api.post('/v1/database/backups');
      await loadBackups();
      await load();
      return result.data;
    },
    async deleteBackup(id) {
      const api = await client();
      await api.delete('/v1/database/backups/{backup_id}', {
        path: { backup_id: id },
      });
      await loadBackups();
      await load();
    },
    async upgrade() {
      const api = await client();
      const result = await api.post('/v1/database/upgrade');
      changed();
      await load();
      return result.data;
    },
    async restore(id) {
      const api = await client();
      const result = await api.post('/v1/database/restore', {
        body: { backup_id: id },
      });
      status.value = result.data;
      changed();
      return result.data;
    },
    async erase(deleteBackups) {
      const api = await client();
      const result = await api.post('/v1/database/erase', {
        body: { delete_backups: deleteBackups },
      });
      status.value = result.data;
      backups.value = deleteBackups ? [] : null;
      erased.value += 1;
      changed();
      // The backups that were kept are read again, so Settings shows them (D493).
      if (!deleteBackups) await loadBackups().catch(() => {});
      return result.data;
    },
  };
}
