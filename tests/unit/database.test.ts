import { describe, expect, it, vi } from 'vitest';
import { ApiError, type ApiClient } from '../../src/api/client.ts';
import { createDatabase } from '../../src/api/database.ts';
import { databaseStatus } from '../fixtures/api/data.ts';

function make(client: Partial<Record<'get' | 'post', unknown>>) {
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

  it('drops what the screens cached after an upgrade and a restore', async () => {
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
  });
});
