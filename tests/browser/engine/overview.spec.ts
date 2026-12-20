// The Overview against a real engine (GUI.5j, D574): the recent refreshes
// panel shows the refreshes `GET /v1/refreshes` serves, in its order, and the
// watchlists panel shows the watchlists that the rule of D565 picks from what
// `GET /v1/watchlists` and `GET /v1/schedules` serve. The test makes its own watchlist, refreshes it
// and deletes it. Its one entry is a ticker no provider knows, so the refresh
// ends without a provider's data, with or without an SEC identity. See
// README.md in this folder.
import type { Page } from '@playwright/test';
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import {
  recentRefreshCount,
  watchlistsToCheck,
} from '../../../src/views/overviewModel.ts';
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

const unknownTicker = 'ZZZZQ';

const region = (page: Page, name: string) =>
  page.getByRole('main').getByRole('region', { name });

test('the Overview shows the refreshes and the watchlists the engine serves', async ({
  page,
  engine,
}, testInfo) => {
  test.setTimeout(240_000);
  const name = `Overview ${testInfo.project.name}`;
  const created = await engine.post<Schemas['WatchlistDocument']>(
    '/v1/watchlists',
    { name },
  );
  expect(created.status).toBe(201);
  const id = created.body.watchlist_id;
  try {
    await engine.cli([
      'watchlist',
      'add-selection',
      'momentum',
      name,
      unknownTicker,
    ]);
    const started = await engine.post<Schemas['RefreshJobDocument']>(
      '/v1/refreshes',
      { watchlist_id: id },
    );
    expect(started.status).toBe(202);
    const refreshId = started.body.refresh_id;
    await expect
      .poll(
        async () =>
          (
            await engine.get<Schemas['RefreshJobDocument']>(
              `/v1/refreshes/${refreshId}/job?after=0`,
            )
          ).body.state,
        { timeout: 180_000, intervals: [1000] },
      )
      .toMatch(/^(completed|stopped|failed)$/);

    const served = (
      await engine.get<Schemas['RefreshesListDocument']>(
        `/v1/refreshes?limit=${recentRefreshCount}`,
      )
    ).body.items;
    const watchlists = (
      await engine.get<Schemas['WatchlistListDocument']>(
        '/v1/watchlists?limit=500',
      )
    ).body.items;
    const schedules = (
      await engine.get<Schemas['ScheduleListDocument']>(
        '/v1/schedules?limit=500',
      )
    ).body.items;
    expect(served.some((item) => item.refresh_id === refreshId)).toBe(true);

    await openApp(page, engine);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      en.nav.overview,
    );
    const recentRows = region(page, en.overview.recent.heading).locator(
      'tbody tr',
    );
    await expect(recentRows).toHaveCount(served.length);
    for (const [index, item] of served.entries())
      await expect(recentRows.nth(index)).toContainText(
        item.watchlist_name ?? en.refreshes.adHoc,
      );
    // A refresh started through the API names that kind by the engine's term.
    const ours = served.findIndex((item) => item.refresh_id === refreshId);
    expect(served[ours]?.origin_kind).not.toBeNull();
    await expect(
      recentRows.nth(ours).locator('td').nth(1).locator('[data-term-id]'),
    ).toHaveAttribute(
      'data-term-id',
      `refresh-origin-${(served[ours]?.origin_kind ?? '').replace('_', '-')}`,
    );

    const expected = watchlistsToCheck(watchlists, schedules);
    const checkRegion = region(page, en.overview.check.heading);
    if (expected.length === 0)
      await expect(checkRegion).toContainText(en.overview.check.empty);
    else {
      const checkRows = checkRegion.locator('tbody tr');
      await expect(checkRows).toHaveCount(expected.length);
      for (const [index, item] of expected.entries())
        await expect(checkRows.nth(index).locator('th')).toHaveText(
          item.watchlist.display_name,
        );
    }
  } finally {
    await engine.delete(`/v1/watchlists/${id}`);
  }
});
