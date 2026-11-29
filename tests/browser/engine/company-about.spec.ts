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

async function openPanel(page: Page, engine: RealEngine) {
  await openApp(page, engine);
  await page.getByRole('link', { name: watchlistName, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    watchlistName,
  );
  await page
    .getByRole('button', { name: knownTicker, exact: true })
    .first()
    .click();
  await expect(panel(page)).toBeVisible();
}

test.describe('company details', () => {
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
  test('one press on a known ticker fills the identity lines and the company details', async ({
    page,
    engine,
  }) => {
    test.skip(!engine.providers, noProviders);
    await openPanel(page, engine);
    const identity = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response
          .url()
          .endsWith(`/v1/instrument-profiles/${knownTicker}/lookup`),
    );
    const details = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith(`/v1/company-about/${knownTicker}/lookup`),
    );
    const button = section(page).getByRole('button', {
      name: new RegExp(`^(${words.lookUp}|${words.checkAgain})$`),
    });
    // A new database stores no identity: the same press asks for both.
    test.skip(
      (await button.textContent())?.trim() !== words.lookUp,
      'The ticker already has company details stored.',
    );
    await button.click();
    const [identityResponse, detailsResponse] = await Promise.all([
      identity,
      details,
    ]);
    test.skip(
      identityResponse.status() !== 200 || detailsResponse.status() !== 200,
      'The data source answered one of the two lookups with no data or a failure.',
    );
    const profile = (await identityResponse.json()) as {
      instrument_name: string | null;
    };
    if (profile.instrument_name !== null)
      await expect(panel(page)).toContainText(profile.instrument_name);
    const served = (await detailsResponse.json()) as About;
    if (served.country !== null)
      await expect(section(page)).toContainText(served.country);
    const stored = await engine.get<About>(`/v1/company-about/${knownTicker}`);
    expect(stored.status).toBe(200);
  });
});
