import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  engineUrl,
  mockEngine,
  showWatchlists,
  type Handler,
} from './engine-mock.ts';
import { plain } from './expected-text.ts';
import { coreComparison } from '../fixtures/api/compare.ts';
import { profile, venues } from '../fixtures/api/profiles.ts';
import { ok, respond } from '../fixtures/api/server.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

// GUI.7f (D624 to D629): one "Data terms:" line on each screen that shows
// provider data, built from what the engine serves, in the engine's order.

type Classes = Parameters<typeof marks>[0];
const marks = (document: string[]) => ({ document, parts: {} });

const line = (page: Page) => page.locator('.data-terms');
const nav = (page: Page) =>
  page.getByRole('navigation', { name: en.nav.label });

async function open(page: Page, handler?: Handler) {
  await mockEngine(page, handler);
  await page.goto(engineUrl);
  await showWatchlists(page);
}

// The saved run's two documents with their classes replaced.
function runHandler(overview: Classes, full: Classes): Handler {
  return (url) => {
    const match = /^\/v1\/runs\/[^/]+(\/overview)?$/.exec(url.pathname);
    if (!match) return undefined;
    const reply = respond(url);
    if (reply.status !== 200) return undefined;
    return ok({
      ...(reply.body as object),
      license_classes: marks(match[1] === undefined ? full : overview),
    });
  };
}

async function openFirstRun(page: Page, handler?: Handler) {
  await open(page, handler);
  await nav(page).getByRole('link', { name: en.nav.runs }).click();
  await page.locator('tbody tr').first().locator('th a').click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test.describe('the data terms line', () => {
  test('shows the classes of both documents of a saved run, once and in the engine order', async ({
    page,
  }) => {
    await openFirstRun(
      page,
      runHandler(['personal_use_only'], ['open', 'personal_use_only']),
    );
    await expect(line(page)).toHaveCount(1);
    await expect(line(page)).toHaveText(
      'Data terms: Open data, Personal use only.',
    );
    // Each class opens its term (D626).
    await line(page).getByRole('button', { name: 'Personal use only' }).click();
    await expect(page.locator('#details-panel')).toContainText(
      'Data for you alone, on your own devices.',
    );
  });

  test('shows no line for a run whose documents hold no provider data', async ({
    page,
  }) => {
    await openFirstRun(page, runHandler([], []));
    await expect(line(page)).toHaveCount(0);
  });

  test('shows the classes of every cell and the sources of every run on a comparison', async ({
    page,
  }) => {
    const document = structuredClone(coreComparison);
    const runs = document.rows.flatMap((row) =>
      row.entries.flatMap((entry) => (entry.run === null ? [] : [entry.run])),
    );
    runs[0]!.headline!.cells[0]!.license_classes = ['personal_use_only'];
    runs[1]!.headline!.cells[0]!.license_classes = ['attribution_required'];
    runs[0]!.providers = ['yahoo'];
    runs[1]!.providers = ['yahoo', 'sec_edgar'];
    await open(page, (url) =>
      url.pathname === `/v1/refreshes/${document.refresh_id}/compare`
        ? ok(document)
        : undefined,
    );
    await nav(page).getByRole('link', { name: en.nav.refreshes }).click();
    await page.locator('tbody tr').first().locator('th a').click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(line(page)).toHaveCount(1);
    const text = plain(await line(page).innerText());
    expect(text).toMatch(
      /^Data terms: Attribution required, Personal use only\. Sources: .+\.$/,
    );
  });

  test('shows the classes of a ticker profile in its details panel', async ({
    page,
  }) => {
    await open(page, (url) =>
      url.pathname === '/v1/instrument-profiles/ACME'
        ? ok({
            ...profile('ACME', 'Acme Corp', venues.nasdaq, 'equity', 'USD'),
            license_classes: marks(['personal_use_only']),
          })
        : undefined,
    );
    await page.getByRole('link', { name: 'Core' }).click();
    await page
      .getByRole('button', { name: 'ACME', exact: true })
      .first()
      .click();
    await expect(
      page.locator('#details-panel').locator('.data-terms'),
    ).toHaveText('Data terms: Personal use only.');
  });
});
