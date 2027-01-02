// The one-time update of the saved data (GUI.5d, GUI.10), against the engine
// mock. The mock stands in for the engine and its data.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, showWatchlists } from './engine-mock.ts';
import {
  engineWorld,
  newWorld,
  workspaceKey,
  type World,
} from './engine-world.ts';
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
  test.use({ allowedHttpStatuses: [503] });

  test('shows the update screen in place of every screen and goes on after the update', async ({
    page,
  }) => {
    const { engine, state } = await start(page, {
      database: { state: 'upgrade_required', backups: [] },
    });
    await expect(h1(page)).toHaveText(en.dataCare.upgrade.title);
    await expect(page.getByText(en.dataCare.upgrade.intro)).toBeVisible();
    await expect(page.getByText(en.dataCare.upgrade.host)).toBeVisible();
    await expect(
      page.getByRole('button', { name: en.suiteManager.open }),
    ).toBeVisible();
    // The Suite Manager makes the update; the application makes none.
    state.database.state = 'ready';
    await page
      .getByRole('button', { name: en.dataCare.upgrade.checkAgain })
      .click();
    // The application goes on to the Overview, its home screen (D569).
    await expect(h1(page)).toHaveText(en.nav.overview);
    expect(engine.actions('POST', '/v1/database/upgrade')).toHaveLength(0);
    expect(engine.rejected).toEqual([]);
  });
});
