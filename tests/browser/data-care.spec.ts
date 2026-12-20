// The one-time update of the saved data, the backups in Settings, restoring a
// backup and removing all data (GUI.5d), against the engine mock. The engine
// keeps the data and its backups; the mock stands in for both.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, showWatchlists } from './engine-mock.ts';
import {
  engineWorld,
  newWorld,
  workspaceKey,
  type World,
} from './engine-world.ts';
import { instantText, plain } from './expected-text.ts';
import { backupDocument } from '../fixtures/api/data.ts';
import { selectionHandler } from '../fixtures/api/selection.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name });

async function start(
  page: Page,
  world: Partial<World> & { inSample?: boolean } = {},
  options: { firstRunSeen?: boolean } = {},
) {
  const { inSample, ...engineState } = world;
  if (inSample === true)
    await page.addInitScript(
      ([key, name]) => {
        if (sessionStorage.getItem('seeded') === null) {
          localStorage.setItem(key!, name!);
          sessionStorage.setItem('seeded', 'yes');
        }
      },
      [workspaceKey, 'sample'],
    );
  if (options.firstRunSeen === false)
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
  const state = newWorld({
    ...(inSample === true ? { samples: ['sample'] } : {}),
    ...engineState,
  });
  const served = engineWorld(state);
  const forms = selectionHandler();
  const engine = await mockEngine(
    page,
    (url, request) => served(url, request) ?? forms(url),
  );
  await page.goto(engineUrl);
  // The update screen and the first-run screen stand in front of the screens.
  if (
    world.database?.state !== 'upgrade_required' &&
    options.firstRunSeen !== false
  )
    await showWatchlists(page);
  return { engine, state };
}

const older = backupDocument('manual', '2026-11-20T09:30:00Z');
const newer = backupDocument('manual', '2026-12-01T15:45:00Z');

test.describe('the one-time update of the saved data', () => {
  // The engine refuses other requests with 503 while the data needs it.
  test.use({ allowedHttpStatuses: [503, 500] });

  test('shows the update screen in place of every screen, makes the update and continues', async ({
    page,
  }) => {
    const { engine, state } = await start(page, {
      database: { state: 'upgrade_required', backups: [], upgradeFails: null },
    });
    await expect(h1(page)).toHaveText(en.dataCare.upgrade.title);
    await expect(page.getByText(en.dataCare.upgrade.intro)).toBeVisible();
    await page
      .getByRole('button', { name: en.dataCare.upgrade.button })
      .click();
    await expect(page.getByText(en.dataCare.upgrade.done)).toBeVisible();
    const made = state.database.backups[0]!;
    const time = await instantText(page, made.created_at);
    await expect(
      page.getByText(
        plain(en.dataCare.upgrade.backupMade.replace('{time}', time)),
      ),
    ).toBeVisible();
    expect(engine.actions('POST', '/v1/database/upgrade')).toHaveLength(1);
    await page
      .getByRole('button', { name: en.dataCare.upgrade.continue })
      .click();
    // The application goes on to the Overview, its home screen (D569).
    await expect(h1(page)).toHaveText(en.nav.overview);
    expect(engine.rejected).toEqual([]);
  });

  test('says nothing was changed when the backup could not be made, and lets the person try again', async ({
    page,
  }) => {
    const { state } = await start(page, {
      database: {
        state: 'upgrade_required',
        backups: [],
        upgradeFails: 'database_backup_failed',
      },
    });
    await page
      .getByRole('button', { name: en.dataCare.upgrade.button })
      .click();
    await expect(
      page.getByText(en.dataCare.failure.backupFailed),
    ).toBeVisible();
    state.database.upgradeFails = null;
    await page
      .getByRole('button', { name: en.dataCare.upgrade.button })
      .click();
    await expect(page.getByText(en.dataCare.upgrade.done)).toBeVisible();
  });

  test('offers to restore the backup made first when the update fails midway', async ({
    page,
  }) => {
    const before = backupDocument('before_upgrade', '2026-12-03T11:00:00Z');
    const { engine } = await start(page, {
      database: {
        state: 'upgrade_required',
        backups: [before],
        upgradeFails: 'database_migration_failed',
      },
    });
    await page
      .getByRole('button', { name: en.dataCare.upgrade.button })
      .click();
    await expect(
      page.getByText(en.dataCare.failure.updateFailed),
    ).toBeVisible();
    await page
      .getByRole('button', { name: en.dataCare.upgrade.restoreLatest })
      .click();
    const posts = await engine.recordedActions('POST', '/v1/database/restore');
    expect(posts[0]?.body).toEqual({ backup_id: before.id });
    await expect(
      page.getByRole('button', { name: en.dataCare.upgrade.restoreLatest }),
    ).toHaveCount(0);
  });
});

test.describe('the backups in Settings', () => {
  test('lists the backups in words, with no id or path, and makes one', async ({
    page,
  }) => {
    const { engine } = await start(page, {
      database: { state: 'ready', backups: [newer, older], upgradeFails: null },
    });
    await navLink(page, en.nav.settings).click();
    const rows = page.getByRole('listitem').filter({
      hasText: en.dataCare.backups.kind.manual,
    });
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText(
      plain(await instantText(page, newer.created_at)),
    );
    await expect(page.locator('body')).not.toContainText(newer.id);
    await expect(page.getByText(en.dataCare.backups.storage)).toBeVisible();
    await page.getByRole('button', { name: en.dataCare.backups.make }).click();
    await expect(rows).toHaveCount(3);
    expect(engine.actions('POST', '/v1/database/backups')).toHaveLength(1);
    expect(engine.rejected).toEqual([]);
  });

  test('deletes a backup after asking, and says when there are none', async ({
    page,
  }) => {
    const { engine } = await start(page, {
      database: { state: 'ready', backups: [older], upgradeFails: null },
    });
    await navLink(page, en.nav.settings).click();
    await page
      .getByRole('button', { name: en.dataCare.backups.delete })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(en.dataCare.backups.deleteTitle);
    await dialog
      .getByRole('button', { name: en.dataCare.backups.delete })
      .click();
    await expect(page.getByText(en.dataCare.backups.none)).toBeVisible();
    expect(
      engine.actions('DELETE', `/v1/database/backups/${older.id}`),
    ).toHaveLength(1);
  });

  test('restores a backup after the question names what changes, then opens Watchlists', async ({
    page,
  }) => {
    const { engine, state } = await start(page, {
      database: { state: 'ready', backups: [older], upgradeFails: null },
    });
    await navLink(page, en.nav.settings).click();
    await page
      .getByRole('button', { name: en.dataCare.backups.restore })
      .click();
    const dialog = page.getByRole('dialog');
    const time = await instantText(page, older.created_at);
    await expect(dialog).toContainText(
      plain(en.dataCare.backups.restoreBody.replaceAll('{time}', time)),
    );
    await dialog
      .getByRole('button', { name: en.dataCare.backups.restore })
      .click();
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    const posts = await engine.recordedActions('POST', '/v1/database/restore');
    expect(posts[0]?.body).toEqual({ backup_id: older.id });
    // The engine made a backup of the data it replaced.
    expect(state.database.backups[0]?.kind).toBe('before_restore');
  });

  test.describe('older data', () => {
    // The engine refuses other requests with 503 while the data needs its update.
    test.use({ allowedHttpStatuses: [503] });

    test('goes to the update screen when the restored data is older', async ({
      page,
    }) => {
      const oldData = { ...older, revision: '0006' };
      await start(
        page,
        {
          database: { state: 'ready', backups: [oldData], upgradeFails: null },
        },
        {},
      );
      await navLink(page, en.nav.settings).click();
      await page
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await expect(h1(page)).toHaveText(en.dataCare.upgrade.title);
    });
  });

  test.describe('a refusal', () => {
    test.use({ allowedHttpStatuses: [409] });

    test('says a backup from a newer version cannot be used', async ({
      page,
    }) => {
      const future = { ...older, engine_version: '9.9.9' };
      await start(page, {
        database: { state: 'ready', backups: [future], upgradeFails: null },
      });
      await navLink(page, en.nav.settings).click();
      await page
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await expect(
        page.getByRole('dialog').getByText(en.dataCare.failure.incompatible),
      ).toBeVisible();
    });
  });

  test.describe('a refresh that runs', () => {
    test.use({ allowedHttpStatuses: [409] });

    test('is named when the engine refuses a restore, with Try again', async ({
      page,
    }) => {
      await start(page, {
        refreshRunning: true,
        database: { state: 'ready', backups: [older], upgradeFails: null },
      });
      await navLink(page, en.nav.settings).click();
      await page
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      const dialog = page.getByRole('dialog');
      await dialog
        .getByRole('button', { name: en.dataCare.backups.restore })
        .click();
      await expect(
        dialog.getByText(en.dataCare.failure.inProgress),
      ).toBeVisible();
      await expect(
        dialog.getByRole('button', { name: en.common.tryAgain }),
      ).toBeVisible();
    });
  });

  test('offers only the way back while the sample workspace is open', async ({
    page,
  }) => {
    await start(page, { inSample: true });
    await navLink(page, en.nav.settings).click();
    await expect(page.getByText(en.dataCare.sampleOpen)).toBeVisible();
    await expect(
      page.getByRole('button', { name: en.dataCare.backups.make }),
    ).toHaveCount(0);
  });
});

test.describe('removing all data', () => {
  const identity = { name: 'Ada', email: 'ada@example.com' };
  const withBackup = (page: Page) =>
    start(
      page,
      {
        identity,
        database: { state: 'ready', backups: [older], upgradeFails: null },
      },
      { firstRunSeen: true },
    );

  test('keeps the backups by default, needs the box ticked, then opens Getting started', async ({
    page,
  }) => {
    const { engine, state } = await withBackup(page);
    await navLink(page, en.nav.settings).click();
    await page.getByRole('button', { name: en.dataCare.erase.button }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(en.dataCare.erase.kept);
    await expect(dialog).not.toContainText(en.dataCare.erase.item.backups);
    await expect(dialog).toContainText(en.dataCare.erase.undone);
    await expect(dialog.getByLabel(en.dataCare.erase.checkBackups)).toHaveCount(
      0,
    );
    const confirm = dialog.getByRole('button', {
      name: en.dataCare.erase.confirm,
    });
    // Not ticked: pressing it sends nothing.
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await confirm.click({ force: true });
    expect(engine.actions('POST', '/v1/database/erase')).toHaveLength(0);
    await dialog.getByLabel(en.dataCare.erase.check).check();
    await confirm.click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    const sent = engine.actions('POST', '/v1/database/erase');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toEqual({ delete_backups: false });
    expect(state.database.backups).toEqual([older]);
    // The name and the email are in the settings folder, which an erase leaves alone.
    expect(state.identity).toEqual(identity);
    await expect(page.getByText(en.firstRun.heading)).toHaveCount(0);
    expect(engine.rejected).toEqual([]);
  });

  test('lets the person restore a kept backup after the data was removed', async ({
    page,
  }) => {
    const { engine, state } = await withBackup(page);
    await navLink(page, en.nav.settings).click();
    await page.getByRole('button', { name: en.dataCare.erase.button }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(en.dataCare.erase.check).check();
    await dialog
      .getByRole('button', { name: en.dataCare.erase.confirm })
      .click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    const current = page.locator('.sidebar a[aria-current="page"]');
    // Settings lists the kept backup.
    await navLink(page, en.nav.settings).click();
    await expect(h1(page)).toHaveText(en.settings.heading);
    await expect(current).toHaveText(en.nav.settings);
    const time = await instantText(page, older.created_at);
    await expect(page.getByText(time)).toBeVisible();
    await page
      .getByRole('button', { name: en.dataCare.backups.restore })
      .first()
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.dataCare.backups.restore })
      .click();
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    const posts = await engine.recordedActions('POST', '/v1/database/restore');
    expect(posts).toHaveLength(1);
    expect(state.database.state).toBe('ready');
    expect(engine.rejected).toEqual([]);
  });

  test('deletes the backups too only after a second explicit confirmation', async ({
    page,
  }) => {
    const { engine, state } = await withBackup(page);
    await navLink(page, en.nav.settings).click();
    await page.getByRole('button', { name: en.dataCare.erase.button }).click();
    const dialog = page.getByRole('dialog');
    const confirm = dialog.getByRole('button', {
      name: en.dataCare.erase.confirm,
    });
    await dialog.getByLabel(en.dataCare.erase.check).check();
    await dialog.getByLabel(en.dataCare.erase.alsoDelete).check();
    await expect(dialog).toContainText(en.dataCare.erase.item.backups);
    await expect(dialog).not.toContainText(en.dataCare.erase.kept);
    // The second box is still needed.
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await confirm.click({ force: true });
    expect(engine.actions('POST', '/v1/database/erase')).toHaveLength(0);
    await dialog.getByLabel(en.dataCare.erase.checkBackups).check();
    await confirm.click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    const sent = engine.actions('POST', '/v1/database/erase');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toEqual({ delete_backups: true });
    expect(state.database.backups).toEqual([]);
    expect(engine.rejected).toEqual([]);
  });

  test('offers no choice about backups when there are none', async ({
    page,
  }) => {
    await start(page, {
      identity,
      database: { state: 'ready', backups: [], upgradeFails: null },
    });
    await navLink(page, en.nav.settings).click();
    await page.getByRole('button', { name: en.dataCare.erase.button }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(en.dataCare.erase.undone);
    await expect(dialog.getByLabel(en.dataCare.erase.alsoDelete)).toHaveCount(
      0,
    );
    await expect(dialog).not.toContainText(en.dataCare.erase.kept);
  });
});
