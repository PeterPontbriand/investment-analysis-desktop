// Backups and restore against a real engine (GUI.5d): what Settings shows and
// sends is what the engine keeps. It uses the worker's throwaway database and
// leaves the backups it makes deleted. Removing all data is not run here,
// because it would delete the data the other tests of the worker read; the
// mocked tests cover that screen, and the engine's own tests cover the
// operation. No provider is reached. See README.md in this folder.
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

const openSettings = async (
  page: import('@playwright/test').Page,
  engine: Parameters<typeof openApp>[1],
) => {
  await openApp(page, engine);
  await page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name: en.nav.settings })
    .click();
};

const list = async (engine: Parameters<typeof openApp>[1]) =>
  (await engine.get<Schemas['BackupListDocument']>('/v1/database/backups')).body
    .backups;

test.describe('the backups against the engine', () => {
  test('makes a backup through the engine and deletes it after asking', async ({
    page,
    engine,
  }) => {
    const before = await list(engine);
    await openSettings(page, engine);
    await page.getByRole('button', { name: en.dataCare.backups.make }).click();
    await expect
      .poll(async () => (await list(engine)).length)
      .toBe(before.length + 1);
    const made = (await list(engine)).find(
      (backup) => !before.some((known) => known.id === backup.id),
    )!;
    expect(made.kind).toBe('manual');
    // A backup is named by its time only: neither its id nor a path is shown.
    await expect(page.locator('body')).not.toContainText(made.id);
    const status = (
      await engine.get<Schemas['DatabaseStatusDocument']>('/v1/database')
    ).body;
    expect(status.state).toBe('ready');
    expect(status.backups).toBe(before.length + 1);

    await page
      .getByRole('listitem')
      .filter({ hasText: en.dataCare.backups.kind.manual })
      .first()
      .getByRole('button', { name: en.dataCare.backups.delete })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.dataCare.backups.delete })
      .click();
    await expect
      .poll(async () => (await list(engine)).length)
      .toBe(before.length);
  });

  test('restores a backup: what was stored since is gone', async ({
    page,
    engine,
  }) => {
    const before = (
      await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity')
    ).body;
    const made = await engine.post<Schemas['BackupDocument']>(
      '/v1/database/backups',
    );
    expect(made.status).toBe(201);
    try {
      await engine.put('/v1/sec-identity', {
        identity: 'Test Person test.person@example.com',
      });
      await openSettings(page, engine);
      await page
        .getByRole('listitem')
        .filter({ hasText: en.dataCare.backups.kind.manual })
        .first()
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        en.nav.watchlists,
      );
      const after = (
        await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity')
      ).body;
      expect(after.source).toBe(
        before.source === 'stored' ? 'stored' : before.source,
      );
      expect(after.identity).toBe(before.identity);
      // The engine made a backup of the data it replaced.
      expect(
        (await list(engine)).some((b) => b.kind === 'before_restore'),
      ).toBe(true);
    } finally {
      await engine.delete('/v1/sec-identity');
      for (const backup of await list(engine))
        if (backup.kind === 'manual')
          await engine.delete(`/v1/database/backups/${backup.id}`);
    }
  });
});
