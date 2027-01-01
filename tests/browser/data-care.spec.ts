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
