// Prices on the watchlist screen against a real engine (GUI.5n): a watchlist of
// one known ticker shows a price with a currency, and the currency is the one
// the engine serves for the same ticker. It asserts the shape of what is shown
// and never a value, because a price changes. The test makes its own watchlist
// and deletes it at the end. See README.md in this folder.
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import {
  expect,
  knownTicker,
  openApp,
  showWatchlists,
  test,
} from './real-engine.ts';

type Schemas = components['schemas'];

const noProviders = 'The data providers cannot be reached from this machine.';

test('the watchlist screen shows the price the engine serves, with its currency', async ({
  page,
  engine,
}, testInfo) => {
  test.skip(!engine.providers, noProviders);
  const info = (await engine.get<Schemas['InfoDocument']>('/v1/info')).body;
  expect(info.features, 'the engine lists the prices feature').toContain(
    'prices',
  );
  const name = `Prices ${testInfo.project.name}`;
  const created = await engine.post<Schemas['WatchlistDocument']>(
    '/v1/watchlists',
    { name },
  );
  expect(created.status).toBe(201);
  const id = created.body.watchlist_id;
  try {
    const added = await engine.post(`/v1/watchlists/${id}/entries`, {
      method_id: 'sma_crossover',
      tickers: [knownTicker],
    });
    expect(added.status).toBe(201);
    const served = (
      await engine.get<Schemas['PricesDocument']>(
        `/v1/prices?tickers=${knownTicker}`,
      )
    ).body.items[0];
    test.skip(
      served?.outcome !== 'ok',
      'The engine has no price for the ticker.',
    );

    await openApp(page, engine);
    await showWatchlists(page);
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    const row = page.getByRole('table').first().locator('tbody tr').first();
    const price = row.getByRole('button', { name: /\d/ }).filter({
      hasText: served?.quote_currency ?? '',
    });
    await expect(price.first()).toBeVisible();
    if (served?.quote_currency != null)
      await expect(price.first()).toContainText(served.quote_currency);
    await expect(
      page.getByRole('button', { name: en.prices.update }),
    ).toBeVisible();
  } finally {
    await engine.delete(`/v1/watchlists/${id}`);
  }
});
