import { describe, expect, it, vi } from 'vitest';
import { ApiError, type ApiClient } from '../../src/api/client.ts';
import { createDatabase } from '../../src/api/database.ts';
import { backupDocument, databaseStatus } from '../fixtures/api/data.ts';

function make(client: Partial<Record<'get' | 'post' | 'delete', unknown>>) {
  const changed = vi.fn();
  const database = createDatabase(
    () => Promise.resolve(client as unknown as ApiClient),
    changed,
  );
  return { database, changed };
}

describe('the database cache', () => {
  it('keeps the status the engine answers', async () => {
    const get = vi.fn(() =>
      Promise.resolve({ data: databaseStatus('upgrade_required', 2) }),
    );
    const { database } = make({ get });
    expect(database.supported.value).toBeNull();
    expect(database.upgradeNeeded.value).toBe(false);
    await database.load();
    expect(get).toHaveBeenCalledWith('/v1/database');
    expect(database.supported.value).toBe(true);
    expect(database.upgradeNeeded.value).toBe(true);
  });

  it('takes an engine without the operations as unsupported', async () => {
    const missing = new ApiError('failure', {
      status: 404,
      reasonCode: 'endpoint_not_found',
    });
    const { database } = make({ get: () => Promise.reject(missing) });
    await expect(database.load()).resolves.toBeNull();
    expect(database.supported.value).toBe(false);
    expect(database.upgradeNeeded.value).toBe(false);
  });

  it('passes every other failure on', async () => {
    const busy = new ApiError('failure', {
      status: 503,
      reasonCode: 'database_busy',
    });
    const { database } = make({ get: () => Promise.reject(busy) });
    await expect(database.load()).rejects.toBe(busy);
    expect(database.supported.value).toBeNull();
  });

  it('makes a backup and reads the list and status again', async () => {
    const backup = backupDocument('manual', '2026-12-03T10:00:00Z');
    const get = vi.fn((path: string) =>
      Promise.resolve({
        data:
          path === '/v1/database/backups'
            ? { schema_version: 1, backups: [backup] }
            : databaseStatus('ready', 1),
      }),
    );
    const post = vi.fn(() => Promise.resolve({ data: backup }));
    const { database, changed } = make({ get, post });
    await expect(database.makeBackup()).resolves.toEqual(backup);
    expect(post).toHaveBeenCalledWith('/v1/database/backups');
    expect(database.backups.value).toEqual([backup]);
    expect(database.status.value?.backups).toBe(1);
    expect(changed).not.toHaveBeenCalled();
  });

  it('deletes a backup by its id as a path parameter', async () => {
    const del = vi.fn(() => Promise.resolve({ data: {} }));
    const get = vi.fn((path: string) =>
      Promise.resolve({
        data:
          path === '/v1/database/backups'
            ? { schema_version: 1, backups: [] }
            : databaseStatus(),
      }),
    );
    const { database } = make({ get, delete: del });
    await database.deleteBackup('bk-1');
    expect(del).toHaveBeenCalledWith('/v1/database/backups/{backup_id}', {
      path: { backup_id: 'bk-1' },
    });
    expect(database.backups.value).toEqual([]);
  });

  it('drops what the screens cached after an upgrade, a restore and an erase', async () => {
    const post = vi.fn((path: string) =>
      Promise.resolve({
        data:
          path === '/v1/database/upgrade'
            ? {
                schema_version: 1,
                outcome: 'upgraded',
                backup: null,
                from_revision: '0006',
                to_revision: '0010',
              }
            : databaseStatus(path.endsWith('erase') ? 'missing' : 'ready'),
      }),
    );
    const get = vi.fn(() => Promise.resolve({ data: databaseStatus() }));
    const { database, changed } = make({ get, post });
    await database.upgrade();
    expect(changed).toHaveBeenCalledTimes(1);
    await database.restore('bk-1');
    expect(post).toHaveBeenLastCalledWith('/v1/database/restore', {
      body: { backup_id: 'bk-1' },
    });
    expect(changed).toHaveBeenCalledTimes(2);
    expect(database.erased.value).toBe(0);
    await database.erase(true);
    expect(post).toHaveBeenLastCalledWith('/v1/database/erase', {
      body: { delete_backups: true },
    });
    expect(changed).toHaveBeenCalledTimes(3);
    expect(database.erased.value).toBe(1);
    expect(database.status.value?.state).toBe('missing');
    expect(database.backups.value).toEqual([]);
  });

  it('keeps the backups and reads them again when an erase does not delete them', async () => {
    const kept = {
      schema_version: 1,
      backups: [backupDocument('manual', '2026-12-01T15:45:00Z')],
    };
    const post = vi.fn(() =>
      Promise.resolve({ data: databaseStatus('missing') }),
    );
    const get = vi.fn(() => Promise.resolve({ data: kept }));
    const { database } = make({ get, post });
    await database.erase(false);
    expect(post).toHaveBeenLastCalledWith('/v1/database/erase', {
      body: { delete_backups: false },
    });
    expect(get).toHaveBeenCalledWith('/v1/database/backups');
    expect(database.backups.value).toEqual(kept.backups);
    expect(database.erased.value).toBe(1);
  });
});
