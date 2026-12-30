// The Desktop app's own guide, the Help search and the Learn more links (GUI.8).
// Each test runs left to right and right to left, against the engine mock.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, showWatchlists } from './engine-mock.ts';
import { engineWorld, newWorld, workspaceKey } from './engine-world.ts';
import { backupDocument, helpIndex } from '../fixtures/api/data.ts';
import { selectionHandler } from '../fixtures/api/selection.ts';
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

const crumb = (page: Page, direction: Direction, name: string) =>
  page
    .getByRole('navigation', { name: direction.words.breadcrumb.label })
    .getByRole('link', { name, exact: true });
const headingOf = (page: Page, id: string) =>
  page.locator(`#${sectionElementId(id)}`);

// A heading that has focus is of no use under the bar that stays at the top.
async function expectClearOfBar(page: Page, id: string) {
  await expect(headingOf(page, id)).toBeFocused();
  await expect
    .poll(async () => {
      const bar = (await page.locator('.trail-bar').boundingBox())!;
      const heading = (await headingOf(page, id).boundingBox())!;
      return heading.y - (bar.y + bar.height);
    })
    .toBeGreaterThanOrEqual(-1);
}

// The panel of the section on show starts just below the bar, so no part of the
// section before it shows there.
async function expectAtTop(page: Page, id: string) {
  await expectClearOfBar(page, id);
  await expect
    .poll(async () => {
      const bar = (await page.locator('.trail-bar').boundingBox())!;
      const panel = (await page
        .locator('section.panel')
        .filter({ has: headingOf(page, id) })
        .boundingBox())!;
      return panel.y - (bar.y + bar.height);
    })
    .toBeLessThanOrEqual(24);
  const bar = (await page.locator('.trail-bar').boundingBox())!;
  const panel = (await page
    .locator('section.panel')
    .filter({ has: headingOf(page, id) })
    .boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(bar.y + bar.height);
}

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
      // The section left is a crumb, which goes back to it.
      const back = `${desktopGuide.title} ${words.common.separator} Getting started`;
      await crumb(page, direction, back).click();
      await expectClearOfBar(page, 'getting-started');
      await expect(crumb(page, direction, back)).toHaveCount(0);
      await expect(crumb(page, direction, words.nav.help)).toBeVisible();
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
      await expectClearOfBar(page, 'watchlists');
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
      // The results come back, with their words, from what they opened.
      await page
        .getByRole('link', { name: /Your data and backups/ })
        .first()
        .click();
      await expectClearOfBar(page, 'your-data-and-backups');
      await crumb(
        page,
        direction,
        words.help.searchCrumb.replace('{words}', 'backups'),
      ).click();
      await expect(box).toHaveValue('backups');
      await expect(
        page.getByRole('link', { name: /Your data and backups/ }).first(),
      ).toBeVisible();
      // The sidebar's Help starts again with no words.
      await nav(page, direction)
        .getByRole('link', { name: words.nav.help })
        .click();
      await expect(box).toHaveValue('');
      await box.fill('qqqqzzzz');
      await expect(page.getByRole('status')).toHaveText(words.help.searchNone);
      await box.fill('');
      await expect(
        page.getByRole('main').locator('#help-guides'),
      ).toBeVisible();
    });
  });
}

// Every name the guide shows in bold is on a screen that its section describes.
// The names that need a refresh, a schedule or the shared engine service are
// checked where those are set up: refresh-progress, overview, schedule and
// engine-care.
test.describe('the guide against the screens', () => {
  const elsewhere = [
    // In the trail, which shows only after a link; tested below.
    en.breadcrumb.lead,
    // On the first-run screen; identity-and-workspace checks it.
    en.firstRun.skip,
    en.refresh.showProgress,
    en.overview.check.heading,
    en.refresh.viewRun,
    en.refresh.openComparison,
    en.actions.stop,
    en.schedule.save,
    en.schedule.remove,
    en.engineCare.heading,
    en.engineCare.loginStart,
    en.engineCare.restart,
    en.engineCare.stop,
    en.engineCare.report,
    en.engineCare.clientsHeading,
    en.engineCare.permissions.button,
    // Shown only by an engine that lists the prices feature; watchlist-prices
    // checks both.
    en.watchlist.columns.price,
    en.prices.update,
  ];
  const quoted = (id: string) =>
    [
      ...desktopGuide.sections
        .find((section) => section.id === id)!
        .markdown.matchAll(/\*\*([^*]+)\*\*/g),
    ].map((match) => match[1]!);

  async function open(page: Page, sample: boolean) {
    if (sample)
      await page.addInitScript(
        (key) => localStorage.setItem(key, 'sample'),
        workspaceKey,
      );
    const served = engineWorld(
      newWorld({
        identity: { name: 'Ada', email: 'ada@example.com' },
        samples: sample ? ['sample'] : [],
        database: {
          state: 'ready',
          backups: [backupDocument('manual', '2026-12-01T15:45:00Z')],
          upgradeFails: null,
        },
      }),
    );
    const forms = selectionHandler();
    await mockEngine(
      page,
      (url, request) => served(url, request) ?? forms(url),
    );
    await page.goto(engineUrl);
    await showWatchlists(page);
  }

  // The names on show: of controls, headings and labels.
  const names = (page: Page) =>
    page
      .locator('button, a, h1, h2, h3, h4, label, legend')
      .evaluateAll((elements) =>
        elements.flatMap((element) => [
          (element.textContent ?? '').trim(),
          element.getAttribute('aria-label') ?? '',
        ]),
      );
  const go = (page: Page, name: string) =>
    page
      .getByRole('navigation', { name: en.nav.label })
      .getByRole('link', { name, exact: true })
      .click();

  async function expectNames(
    page: Page,
    id: string,
    visits: (() => Promise<unknown>)[],
    // More names of this section that its screens show only in another setup.
    also: string[] = [],
  ) {
    const wanted = quoted(id).filter(
      (name) => !elsewhere.includes(name) && !also.includes(name),
    );
    expect(wanted.length).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (const visit of visits) {
      await visit();
      await expect(
        page.getByRole('main').getByText(en.common.loading),
      ).toHaveCount(0);
      for (const name of await names(page)) seen.add(name);
    }
    expect(
      wanted.filter((name) => !seen.has(name)),
      id,
    ).toEqual([]);
  }

  test('names only what each section’s screens show', async ({ page }) => {
    await open(page, false);
    const main = page.getByRole('main');
    await expectNames(page, 'getting-started', [
      () => go(page, en.nav.gettingStarted),
      () => go(page, en.nav.watchlists),
    ]);
    await expectNames(page, 'watchlists', [
      () => go(page, en.nav.watchlists),
      () =>
        main.getByRole('button', { name: en.watchlists.newWatchlist }).click(),
      async () => {
        await go(page, en.nav.gettingStarted);
        await go(page, en.nav.watchlists);
        await main.getByRole('link', { name: 'Core' }).click();
        await expect(h1(page)).toHaveText('Core');
      },
      async () => {
        await main
          .getByRole('button', { name: en.watchlist.addEntries })
          .click();
        await expect(
          main.getByRole('button', { name: en.addEntries.add, exact: true }),
        ).toBeVisible();
      },
    ]);
    await expectNames(page, 'analyze-a-ticker', [
      async () => {
        await go(page, en.nav.analyze);
        await expect(
          main.getByRole('button', { name: en.analyze.analyze, exact: true }),
        ).toBeVisible();
      },
    ]);
    await expectNames(page, 'refreshes', [
      () => go(page, en.nav.refreshes),
      async () => {
        await go(page, en.nav.watchlists);
        await main.getByRole('link', { name: 'Core' }).click();
        await expect(
          main.getByRole('button', { name: en.schedule.open, exact: true }),
        ).toBeVisible();
      },
    ]);
    await expectNames(page, 'overview', [
      async () => {
        await go(page, en.nav.overview);
        await expect(
          main.getByRole('button', { name: en.overview.recent.all }),
        ).toBeVisible();
      },
    ]);
    await expectNames(page, 'saved-runs-and-comparisons', [
      () => go(page, en.nav.runs),
    ]);
    const settings = async () => {
      await go(page, en.nav.settings);
      await expect(
        main.getByRole('button', { name: en.dataCare.backups.make }),
      ).toBeVisible();
      await expect(
        main
          .getByRole('button', { name: en.identity.save, exact: true })
          .or(
            main.getByRole('button', { name: en.identity.edit, exact: true }),
          ),
      ).toBeVisible();
    };
    await expectNames(page, 'your-data-and-backups', [settings]);
    await expectNames(
      page,
      'settings',
      [settings],
      [en.engineCare.remove.button],
    );
  });

  test('names only what the sample shows, and the steps stay open beside the screens', async ({
    page,
  }) => {
    await open(page, true);
    const main = page.getByRole('main');
    const pane = page.getByRole('complementary', { name: en.tryIt.heading });
    await expect(pane).toHaveCount(0);
    await expectNames(page, 'the-sample-and-try-it', [
      () => go(page, en.nav.gettingStarted),
      () => go(page, en.nav.settings),
      async () => {
        await go(page, en.nav.tryIt);
        await main.getByRole('link', { name: en.nav.watchlists }).click();
        await expect(h1(page)).toHaveText(en.nav.watchlists);
        await expect(pane.getByRole('listitem')).toHaveCount(6);
      },
    ]);
    // Through a step's link, the screen's own links and the sidebar.
    await main.getByRole('link', { name: 'Core' }).click();
    await expect(h1(page)).toHaveText('Core');
    await expect(pane).toBeVisible();
    await pane.getByRole('link', { name: en.nav.runs }).click();
    await expect(h1(page)).toHaveText(en.nav.runs);
    await expect(pane).toBeVisible();
    // The steps are only as tall as they are, and scroll in a short window.
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: size.width, height: 3000 });
    expect((await pane.boundingBox())!.height).toBeLessThan(3000);
    await page.setViewportSize({ width: size.width, height: 300 });
    await expect.poll(async () => (await pane.boundingBox())!.height).toBe(300);
    await page.setViewportSize(size);
    // A term's details leave the steps readable.
    await pane.getByRole('button', { name: en.tryIt.terms.run }).click();
    const details = (await page.locator('#details-panel').boundingBox())!;
    const steps = (await pane.boundingBox())!;
    expect(steps.x + steps.width).toBeLessThanOrEqual(details.x);
    await page.keyboard.press('Escape');
    // One set of steps on the guide's own screen.
    await go(page, en.nav.tryIt);
    await expect(pane).toHaveCount(0);
    await go(page, en.nav.overview);
    await expect(pane).toBeVisible();
    // Below the screen in a narrow window.
    await page.setViewportSize({ width: 800, height: 700 });
    const narrow = (await pane.boundingBox())!;
    expect(narrow.y).toBeGreaterThan(350);
    const sidebar = (await page.locator('.sidebar').boundingBox())!;
    expect(narrow.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width - 1);
    // The screen ends where the steps start and scrolls by itself, so the two
    // scroll bars are one above the other (D648).
    const screen = (await main.boundingBox())!;
    expect(screen.y + screen.height).toBeLessThanOrEqual(narrow.y + 1);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollHeight <=
          document.documentElement.clientHeight,
      ),
    ).toBe(true);
    // A screen opens at its top there too (D646).
    await go(page, en.nav.settings);
    await main.evaluate((element) => element.scrollTo(0, 400));
    expect(await main.evaluate((element) => element.scrollTop)).toBe(400);
    await pane.getByRole('link', { name: en.nav.watchlists }).click();
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    expect(await main.evaluate((element) => element.scrollTop)).toBe(0);
    await page.setViewportSize({ width: 1200, height: 800 });
    await pane.getByRole('button', { name: en.tryIt.close }).click();
    await expect(pane).toHaveCount(0);
  });

  test('a link opens every place at its top, clear of the sample banner', async ({
    page,
  }) => {
    await open(page, true);
    await page.setViewportSize({ width: 1200, height: 600 });
    const main = page.getByRole('main');
    const scrollDown = async () => {
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
    };
    const expectScreenTop = async () => {
      await expect
        .poll(async () => {
          const bar = (await page.locator('.trail-bar').boundingBox())!;
          return (await h1(page).boundingBox())!.y - (bar.y + bar.height);
        })
        .toBeGreaterThanOrEqual(0);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    };
    // Every main screen's Learn more link, and the crumb back to the screen.
    for (const [name, id] of [
      [en.nav.overview, 'overview'],
      [en.nav.gettingStarted, 'getting-started'],
      [en.nav.analyze, 'analyze-a-ticker'],
      [en.nav.watchlists, 'watchlists'],
      [en.nav.refreshes, 'refreshes'],
      [en.nav.runs, 'saved-runs-and-comparisons'],
      [en.nav.settings, 'settings'],
    ] as const) {
      await go(page, name);
      await expectScreenTop();
      await main.getByRole('link', { name: /^Learn more/ }).click();
      await expectAtTop(page, id);
      await expect(page.locator('.breadcrumb .lead')).toBeVisible();
      await page
        .getByRole('navigation', { name: en.breadcrumb.label })
        .getByRole('link', { name, exact: true })
        .click();
      await expect(h1(page)).toBeFocused();
      await expectScreenTop();
    }
    // Inside the guide: the last section, and the crumb back.
    await go(page, en.nav.gettingStarted);
    await main.getByRole('link', { name: /^Learn more/ }).click();
    await main
      .getByRole('link', { name: 'The sample and Try it' })
      .first()
      .click();
    await expectAtTop(page, 'the-sample-and-try-it');
    await page
      .getByRole('navigation', { name: en.breadcrumb.label })
      .getByRole('link', { name: /Getting started$/ })
      .last()
      .click();
    await expectAtTop(page, 'getting-started');
    // A screen opened from one that is scrolled down starts at its top.
    await go(page, en.nav.settings);
    await scrollDown();
    await go(page, en.nav.gettingStarted);
    await expectScreenTop();
  });
});
