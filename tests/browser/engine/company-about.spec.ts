// "About the company" against a real engine (GUI.4d): the section is compared
// with what the engine serves for the same ticker. Nothing here names a
// company, a description or a data source: they come from the engine. See
// README.md in this folder.
import type { Page } from '@playwright/test';
import type { components } from '../../../src/api/schema.ts';
import { instantText } from '../expected-text.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import {
  expect,
  knownTicker,
  openApp,
  test,
  watchlistName,
  type RealEngine,
  showWatchlists,
} from './real-engine.ts';

// A ticker with no stored details is a 404 that the page logs.
test.use({ allowedHttpStatuses: [404] });

type About = components['schemas']['CompanyAboutDocument'];

const noProviders = 'The data providers cannot be reached from this machine.';
const words = en.companyAbout;

const fill = (template: string, values: Record<string, string>) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, value),
    template,
  );

const panel = (page: Page) => page.locator('#details-panel');
const section = (page: Page) =>
  panel(page).getByRole('region', { name: words.heading });

async function openPanel(
  page: Page,
  engine: RealEngine,
  ticker: string = knownTicker,
) {
  await openApp(page, engine);
  await showWatchlists(page);
  await page.getByRole('link', { name: watchlistName, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    watchlistName,
  );
  await page.getByRole('button', { name: ticker, exact: true }).first().click();
  await expect(panel(page)).toBeVisible();
}

test.describe('company details', () => {
  // A second known ticker that nothing has looked up: the engine of a worker is
  // shared, and the first ticker's details are stored by its setup.
  test('one press on a known ticker looks up the details, and the identity when none is stored', async ({
    page,
    engine,
  }) => {
    test.skip(!engine.providers, noProviders);
    const ticker = 'PEP';
    await engine.cli([
      'watchlist',
      'add-selection',
      'momentum',
      watchlistName,
      ticker,
    ]);
    await openPanel(page, engine, ticker);
    const button = section(page).getByRole('button', {
      name: words.lookUp,
      exact: true,
    });
    // The section reads what is stored before it offers a button.
    await expect(
      section(page).getByRole('button', {
        name: new RegExp(`^(${words.lookUp}|${words.checkAgain})$`),
      }),
    ).toBeVisible();
    test.skip(
      (await button.count()) === 0,
      'The ticker already has company details stored.',
    );
    // With an SEC identity the engine already stores the identity; without
    // one the same press must ask for it too.
    const identityStored =
      (await engine.get(`/v1/instrument-profiles/${ticker}`)).status === 200;
    // The identity is read too, and a press before it is known asks for the
    // details only.
    if (!identityStored)
      await expect(panel(page)).toContainText(
        en.tickerDetails.noneStored.replace('{ticker}', ticker),
      );
    const identityRequests: string[] = [];
    page.on('request', (request) => {
      if (
        request.method() === 'POST' &&
        request.url().endsWith(`/v1/instrument-profiles/${ticker}/lookup`)
      )
        identityRequests.push(request.url());
    });
    const details = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith(`/v1/company-about/${ticker}/lookup`),
    );
    const identity = identityStored
      ? null
      : page.waitForResponse(
          (response) =>
            response.request().method() === 'POST' &&
            response.url().endsWith(`/v1/instrument-profiles/${ticker}/lookup`),
        );
    await button.click();
    const detailsResponse = await details;
    test.skip(
      detailsResponse.status() !== 200,
      'The data source has no company details for the known ticker.',
    );
    const served = (await detailsResponse.json()) as About;
    if (served.country !== null)
      await expect(section(page)).toContainText(served.country);
    if (identity === null) expect(identityRequests).toEqual([]);
    else {
      const profile = (await (await identity).json()) as {
        instrument_name: string | null;
      };
      if (profile.instrument_name !== null)
        await expect(panel(page)).toContainText(profile.instrument_name);
    }
  });

  test('looks up a known ticker through the panel and shows what the engine then serves', async ({
    page,
    engine,
  }) => {
    test.skip(!engine.providers, noProviders);
    await openPanel(page, engine);
    await expect(
      section(page).getByRole('button', {
        name: new RegExp(`^(${words.lookUp}|${words.checkAgain})$`),
      }),
    ).toBeVisible();
    // The section asks for the stored details only; press the button.
    const answer = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith(`/v1/company-about/${knownTicker}/lookup`),
    );
    await section(page)
      .getByRole('button', {
        name: new RegExp(`^(${words.lookUp}|${words.checkAgain})$`),
      })
      .click();
    const response = await answer;
    // The data source may have nothing for the ticker: then the section says
    // so, and the test has nothing more to compare.
    test.skip(
      response.status() === 404,
      'The data source has no company details for the known ticker.',
    );
    expect(response.status()).toBe(200);
    const served = (await response.json()) as About;
    await expect(
      section(page).getByRole('heading', { name: words.heading }),
    ).toBeVisible();
    if (served.description !== null)
      await expect(section(page)).toContainText(
        served.description.split('\n')[0]!.slice(0, 60),
      );
    await expect(section(page)).toContainText(
      fill(words.checked, {
        date: await instantText(page, served.refreshed_at),
        source: engine.providerName(served.provider_id) ?? served.provider_id,
      }),
    );
    if (served.country !== null)
      await expect(section(page)).toContainText(served.country);
    if (served.industry !== null)
      await expect(section(page)).toContainText(served.industry);
    // What the section shows is what the engine now stores.
    const stored = await engine.get<About>(`/v1/company-about/${knownTicker}`);
    expect(stored.status).toBe(200);
    expect(stored.body.provider_id).toBe(served.provider_id);
  });
});
