// The explanation of a run that has no number (API.24): four parts in the
// engine's words under the headline, with the term's help on the heading.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  engineUrl,
  mockEngine,
  type Handler,
  showWatchlists,
} from './engine-mock.ts';
import { explanationParts, runDetails } from '../fixtures/api/compare.ts';
import { helpIndex } from '../fixtures/api/data.ts';
import { ok } from '../fixtures/api/server.ts';
import type { components } from '../../src/api/schema.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

const runId = '00000000-0000-4000-8000-000000000001';

// The first saved run, served with the given explanation on its document.
const serving =
  (explanation: components['schemas']['ExplanationPart'] | null): Handler =>
  (url) =>
    url.pathname === `/v1/runs/${runId}`
      ? ok({ ...runDetails[runId]!.document, explanation })
      : undefined;

async function openRun(page: Page, handler: Handler) {
  await mockEngine(page, handler);
  await page.goto(engineUrl);
  await showWatchlists(page);
  await page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name: en.nav.runs })
    .click();
  await page.locator('tbody tr').nth(0).locator('th a').click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

const heading = (page: Page) =>
  page.getByRole('heading', { name: en.runDetail.explanation.heading });
const labels = [
  en.runDetail.explanation.needs,
  en.runDetail.explanation.found,
  en.runDetail.explanation.whyNoNumber,
  en.runDetail.explanation.youCan,
];

test.describe('run explanation', () => {
  test('shows the four parts in the engine words, in order', async ({
    page,
  }) => {
    await openRun(page, serving(explanationParts));
    await expect(heading(page)).toBeVisible();
    const section = page.locator('section[aria-labelledby="run-explanation"]');
    await expect(section.locator('dt')).toHaveText(labels);
    await expect(section.locator('dd')).toHaveText([
      explanationParts.needs!,
      explanationParts.found!,
      explanationParts.why_no_number!,
      explanationParts.you_can!,
    ]);
  });

  test('leaves out a part that is null, with its label', async ({ page }) => {
    await openRun(page, serving({ ...explanationParts, you_can: null }));
    const section = page.locator('section[aria-labelledby="run-explanation"]');
    await expect(section.locator('dt')).toHaveText(labels.slice(0, 3));
    await expect(section).not.toContainText(en.runDetail.explanation.youCan);
  });

  test('shows no section when the run has no explanation', async ({ page }) => {
    await openRun(page, serving(null));
    await expect(heading(page)).toHaveCount(0);
    await expect(page.locator('dl')).toHaveCount(0);
  });

  test('opens the help of the explanation term from its heading', async ({
    page,
  }) => {
    await openRun(page, serving(explanationParts));
    await heading(page).getByRole('button').click();
    const term = helpIndex.groups
      .flatMap((group) => group.terms)
      .find((item) => item.id === explanationParts.term)!;
    await expect(page.locator('#details-panel')).toContainText(term.name);
    await expect(page.locator('#details-panel')).toContainText(term.definition);
  });
});
