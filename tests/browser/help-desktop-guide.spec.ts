// The Desktop app's own guide, the Help search and the Learn more links (GUI.8).
// Each test runs left to right and right to left, against the engine mock.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, showWatchlists } from './engine-mock.ts';
import { helpIndex } from '../fixtures/api/data.ts';
import { readFileSync } from 'node:fs';
import { parseDesktopGuide } from '../../src/api/desktopGuideParser.ts';
import { sectionElementId } from '../../src/api/helpLinks.ts';
import en from '../../src/locales/en.json' with { type: 'json' };
import ar from '../fixtures/locales/ar-XB.json' with { type: 'json' };

const desktopGuide = parseDesktopGuide(
  readFileSync('docs/user/USING_THE_DESKTOP_APP.md', 'utf8'),
);

const directions = [
  { name: 'left to right', dir: 'ltr', words: en },
  { name: 'right to left', dir: 'rtl', words: ar },
] as const;
type Direction = (typeof directions)[number];

async function start(page: Page, direction: Direction) {
  if (direction.dir === 'rtl')
    await page.addInitScript(() => {
      for (const [name, value] of [
        ['languages', ['ar-XB']],
        ['language', 'ar-XB'],
      ] as const)
        Object.defineProperty(navigator, name, {
          get: () => value,
          configurable: true,
        });
    });
  await mockEngine(page);
  await page.goto(engineUrl);
  await showWatchlists(page);
  await expect(page.locator('html')).toHaveAttribute('dir', direction.dir);
}

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const nav = (page: Page, direction: Direction) =>
  page.getByRole('navigation', { name: direction.words.nav.label });

for (const direction of directions) {
  const words = direction.words;

  test.describe(`the Desktop app guide (${direction.name})`, () => {
    test('is the first guide on the Help screen and shows every section', async ({
      page,
    }) => {
      await start(page, direction);
      await nav(page, direction)
        .getByRole('link', { name: words.nav.help })
        .click();
      const first = page.getByRole('main').getByRole('listitem').first();
      await expect(first).toHaveText(desktopGuide.title);
      await first.getByRole('link').click();
      await expect(h1(page)).toHaveText(desktopGuide.title);
      for (const section of desktopGuide.sections)
        await expect(
          page.locator(`#${sectionElementId(section.id)}`),
        ).toHaveText(section.heading);
    });

    test('follows a link to another section of the guide', async ({ page }) => {
      await start(page, direction);
      await nav(page, direction)
        .getByRole('link', { name: words.nav.help })
        .click();
      await page.getByRole('link', { name: desktopGuide.title }).click();
      await page
        .locator(`#${sectionElementId('getting-started')}`)
        .locator('xpath=..')
        .getByRole('link', { name: /Sample|sample/ })
        .first()
        .click();
      await expect(
        page.locator(`#${sectionElementId('the-sample-and-try-it')}`),
      ).toBeFocused();
    });

    test('opens the Settings section from the Learn more link of Settings', async ({
      page,
    }) => {
      await start(page, direction);
      await nav(page, direction)
        .getByRole('link', { name: words.nav.settings })
        .click();
      await page
        .getByRole('link', {
          name: words.learnMore.label.replace(
            '{screen}',
            words.learnMore.screens.settings,
          ),
        })
        .click();
      await expect(
        page.locator(`#${sectionElementId('settings')}`),
      ).toBeFocused();
    });

    test('opens from the Learn more link of a screen', async ({ page }) => {
      await start(page, direction);
      await nav(page, direction)
        .getByRole('link', { name: words.nav.watchlists })
        .click();
      await page
        .getByRole('link', {
          name: words.learnMore.label.replace(
            '{screen}',
            words.learnMore.screens.watchlists,
          ),
        })
        .click();
      await expect(h1(page)).toHaveText(desktopGuide.title);
      await expect(
        page.locator(`#${sectionElementId('watchlists')}`),
      ).toBeFocused();
    });
  });

  test.describe(`the Help search (${direction.name})`, () => {
    test('finds a term and a section of the guide, and shows the lists again when cleared', async ({
      page,
    }) => {
      await start(page, direction);
      await nav(page, direction)
        .getByRole('link', { name: words.nav.help })
        .click();
      const box = page.getByRole('searchbox', {
        name: words.help.searchLabel,
      });
      const termName = helpIndex.groups[0]!.terms[0]!.name;
      await box.fill(termName);
      await expect(
        page
          .getByRole('main')
          .getByRole('button', { name: termName, exact: true })
          .first(),
      ).toBeVisible();
      await box.fill('backups');
      await expect(
        page.getByRole('link', { name: /Using the Desktop app/ }).first(),
      ).toBeVisible();
      await box.fill('qqqqzzzz');
      await expect(page.getByRole('status')).toHaveText(words.help.searchNone);
      await box.fill('');
      await expect(
        page.getByRole('main').locator('#help-guides'),
      ).toBeVisible();
    });
  });
}
