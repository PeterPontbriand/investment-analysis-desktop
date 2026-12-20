// "About the company" in the ticker details panel (GUI.4d, D416 to D418):
// what the engine stores is read when the panel opens, a button looks the
// details up or checks them again, and nothing else asks. Each test runs left
// to right and right to left, against the engine mock.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  engineUrl,
  mockEngine,
  type Handler,
  showWatchlists,
} from './engine-mock.ts';
import { instantText } from './expected-text.ts';
import {
  aboutDocument,
  aboutDocuments,
  lookedUpAbout,
} from '../fixtures/api/companyAbout.ts';
import { lookedUp } from '../fixtures/api/profiles.ts';
import { failure, ok, type Reply } from '../fixtures/api/server.ts';
import en from '../../src/locales/en.json' with { type: 'json' };
import ar from '../fixtures/locales/ar-XB.json' with { type: 'json' };

// The failures these tests provoke are logged by the browser.
test.use({ allowedHttpStatuses: [404, 503] });

const directions = [
  { name: 'left to right', dir: 'ltr', words: en },
  { name: 'right to left', dir: 'rtl', words: ar },
] as const;
type Direction = (typeof directions)[number];

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );

async function start(page: Page, direction: Direction, handler?: Handler) {
  if (direction.dir === 'rtl')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'languages', {
        get: () => ['ar-XB'],
        configurable: true,
      });
      Object.defineProperty(navigator, 'language', {
        get: () => 'ar-XB',
        configurable: true,
      });
    });
  const engine = await mockEngine(page, handler);
  await page.goto(engineUrl);
  await showWatchlists(page);
  await expect(page.locator('html')).toHaveAttribute('dir', direction.dir);
  return engine;
}

const panel = (page: Page) => page.locator('#details-panel');
const tickerButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first();
// The first line of a description, which has line breaks.
const firstLine = (about: { description: string | null }): string =>
  about.description!.split('\n')[0]!;
const aboutPath = (ticker: string) => `/v1/company-about/${ticker}`;

// The watchlist that holds the ticker.
const watchlistOf = (ticker: string) =>
  ticker === 'DIVI' ? 'Dividends' : 'Core';

async function openPanel(page: Page, ticker: string) {
  const watchlist = watchlistOf(ticker);
  await page.getByRole('link', { name: watchlist }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(watchlist);
  await tickerButton(page, ticker).click();
  await expect(panel(page)).toBeVisible();
}

for (const direction of directions) {
  const words = direction.words.companyAbout;
  const locale = direction.dir === 'rtl' ? 'ar-XB' : 'en';
  const section = (page: Page) =>
    panel(page).getByRole('region', { name: words.heading });
  const lookUpButton = (page: Page) =>
    section(page).getByRole('button', { name: words.lookUp, exact: true });
  const checkAgainButton = (page: Page) =>
    section(page).getByRole('button', { name: words.checkAgain, exact: true });
  const label = (page: Page, text: string) =>
    section(page).locator('dt', { hasText: text });

  test.describe(`company details (${direction.name})`, () => {
    test('shows the six details, the checked line and the note for a ticker with details stored', async ({
      page,
    }) => {
      const engine = await start(page, direction);
      await openPanel(page, 'ACME');
      const stored = aboutDocuments.ACME!;
      const body = section(page);
      await expect(body).toContainText(stored.description!.split('\n')[0]!);
      const link = body.getByRole('link', { name: stored.website! });
      await expect(link).toBeVisible();
      await expect(label(page, words.website)).toBeVisible();
      await expect(label(page, words.country)).toBeVisible();
      await expect(body).toContainText(stored.country!);
      await expect(body).toContainText(
        await page.evaluate(
          ([count, tag]) => new Intl.NumberFormat(tag).format(count),
          [stored.employees, locale] as [number, string],
        ),
      );
      await expect(body).toContainText(
        fill(words.chiefExecutiveWithTitle, {
          name: stored.chief_executive!.name,
          title: stored.chief_executive!.title!,
        }),
      );
      await expect(body).toContainText(stored.industry!);
      await expect(
        body.getByRole('button', { name: words.industry, exact: true }),
      ).toBeVisible();
      await expect(body).toContainText(
        fill(words.checked, {
          date: await instantText(page, stored.refreshed_at, locale),
          source: 'Yahoo Finance',
        }),
      );
      await expect(
        body.getByRole('button', { name: words.currentNote, exact: true }),
      ).toBeVisible();
      // The heading is a trigger for its term.
      await expect(
        body
          .getByRole('heading')
          .getByRole('button', { name: words.heading, exact: true }),
      ).toBeVisible();
      // Stored details offer "Check again", and nothing is cut.
      await expect(checkAgainButton(page)).toBeVisible();
      await expect(lookUpButton(page)).toHaveCount(0);
      await expect(
        body.getByRole('button', { name: words.showMore }),
      ).toHaveCount(0);
      // One read, and no lookup.
      expect(engine.paths(aboutPath('ACME'))).toHaveLength(1);
      expect(engine.actions('POST', `${aboutPath('ACME')}/lookup`)).toEqual([]);
    });

    test('has no line for a missing detail', async ({ page }) => {
      await start(page, direction);
      await openPanel(page, 'ZED');
      const body = section(page);
      await expect(body).toContainText(firstLine(aboutDocuments.ZED!));
      for (const missing of [
        words.website,
        words.country,
        words.employees,
        words.chiefExecutive,
        words.industry,
      ])
        await expect(label(page, missing)).toHaveCount(0);
    });

    test('a chief executive with no title shows the name alone', async ({
      page,
    }) => {
      await start(page, direction, (url) =>
        url.pathname === aboutPath('ACME')
          ? ok(
              aboutDocument('ACME', {
                chief_executive: { name: 'Ada Bolt', title: null },
              }),
            )
          : undefined,
      );
      await openPanel(page, 'ACME');
      await expect(section(page).locator('dd').first()).toHaveText('Ada Bolt');
    });

    test('with none stored offers one button, and asks nothing until it is pressed', async ({
      page,
    }) => {
      const engine = await start(page, direction);
      await openPanel(page, 'DIVI');
      await expect(lookUpButton(page)).toBeVisible();
      await expect(checkAgainButton(page)).toHaveCount(0);
      await expect(label(page, words.website)).toHaveCount(0);
      await expect(section(page)).not.toContainText(words.currentNote);
      expect(engine.paths(aboutPath('DIVI'))).toHaveLength(1);
      expect(engine.actions('POST', `${aboutPath('DIVI')}/lookup`)).toEqual([]);
      await lookUpButton(page).click();
      const found = lookedUpAbout('DIVI');
      await expect(section(page)).toContainText(found.description!);
      await expect(section(page)).toContainText(found.country!);
      await expect(section(page)).toContainText(found.industry!);
      // A name with no title shows alone.
      await expect(section(page)).toContainText(found.chief_executive!.name);
      await expect(checkAgainButton(page)).toBeVisible();
      expect(
        engine.actions('POST', `${aboutPath('DIVI')}/lookup`),
      ).toHaveLength(1);
      // The lookup replaced the cached copy: closing and opening the panel
      // reads nothing again.
      await page.keyboard.press('Escape');
      await tickerButton(page, 'DIVI').click();
      await expect(section(page)).toContainText(found.description!);
      expect(engine.paths(aboutPath('DIVI'))).toHaveLength(1);
    });

    test('"Check again" replaces the shown details', async ({ page }) => {
      const replaced = aboutDocument('ACME', {
        refreshed_at: '2026-11-29T15:00:00+00:00',
        description: 'A new description.',
        country: 'Elbonia',
      });
      const engine = await start(page, direction, (url, request) =>
        request.method === 'POST' &&
        url.pathname === `${aboutPath('ACME')}/lookup`
          ? ok(replaced)
          : undefined,
      );
      await openPanel(page, 'ACME');
      await expect(section(page)).toContainText(aboutDocuments.ACME!.country!);
      await checkAgainButton(page).click();
      await expect(section(page)).toContainText('A new description.');
      await expect(section(page)).toContainText('Elbonia');
      await expect(section(page)).not.toContainText(
        aboutDocuments.ACME!.country!,
      );
      await expect(label(page, words.website)).toHaveCount(0);
      expect(
        engine.actions('POST', `${aboutPath('ACME')}/lookup`),
      ).toHaveLength(1);
    });

    test('a lookup that finds nothing says so, with no failure screen', async ({
      page,
    }) => {
      await start(page, direction, (url, request) =>
        request.method === 'POST' &&
        url.pathname === `${aboutPath('DIVI')}/lookup`
          ? failure(404, 'provider_no_data', 'The source has nothing.')
          : undefined,
      );
      await openPanel(page, 'DIVI');
      await lookUpButton(page).click();
      await expect(section(page)).toContainText(
        fill(words.noneFound, { ticker: 'DIVI' }),
      );
      await expect(section(page).getByRole('alert')).toHaveCount(0);
      await expect(
        section(page).getByRole('button', {
          name: direction.words.common.tryAgain,
        }),
      ).toHaveCount(0);
      // It can be asked again.
      await expect(lookUpButton(page)).toBeVisible();
    });

    test('"Check again" that finds nothing keeps the stored details and says so beneath them, and a later lookup clears the message', async ({
      page,
    }) => {
      let empty = true;
      const replaced = aboutDocument('ACME', {
        refreshed_at: '2026-11-29T15:00:00+00:00',
        description: 'A new description.',
      });
      await start(page, direction, (url, request) =>
        request.method === 'POST' &&
        url.pathname === `${aboutPath('ACME')}/lookup`
          ? empty
            ? failure(404, 'provider_no_data', 'The source has nothing.')
            : ok(replaced)
          : undefined,
      );
      await openPanel(page, 'ACME');
      const stored = aboutDocuments.ACME!;
      await checkAgainButton(page).click();
      const none = fill(words.noneFound, { ticker: 'ACME' });
      await expect(section(page)).toContainText(none);
      // Everything stored is still shown, with its checked line and button.
      await expect(section(page)).toContainText(firstLine(stored));
      await expect(section(page)).toContainText(stored.country!);
      await expect(section(page)).toContainText(
        fill(words.checked, {
          date: await instantText(page, stored.refreshed_at, locale),
          source: 'Yahoo Finance',
        }),
      );
      await expect(section(page).getByRole('alert')).toHaveCount(0);
      await expect(checkAgainButton(page)).toBeVisible();
      // The message sits beneath the details.
      const below = await section(page).evaluate((element, text) => {
        const message = [...element.querySelectorAll('p')].find((p) =>
          p.textContent?.includes(text),
        );
        const list = element.querySelector('dl');
        return (
          message !== undefined &&
          list !== null &&
          Boolean(
            list.compareDocumentPosition(message) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          )
        );
      }, none);
      expect(below).toBe(true);
      empty = false;
      await checkAgainButton(page).click();
      await expect(section(page)).toContainText('A new description.');
      await expect(section(page)).not.toContainText(none);
    });

    for (const [address, isLink] of [
      ['https://www.example.com/acme', true],
      ['http://www.example.com/acme', false],
    ] as const)
      test(`shows the website ${address} as ${isLink ? 'a link' : 'text with no link'}`, async ({
        page,
      }) => {
        await start(page, direction, (url) =>
          url.pathname === aboutPath('ACME')
            ? ok({ ...aboutDocuments.ACME!, website: address })
            : undefined,
        );
        await openPanel(page, 'ACME');
        await expect(section(page)).toContainText(address);
        await expect(section(page).getByRole('link')).toHaveCount(
          isLink ? 1 : 0,
        );
      });

    test('a lookup that fails shows the failure with Try again, which asks again', async ({
      page,
    }) => {
      let busy = true;
      const engine = await start(page, direction, (url, request) =>
        request.method === 'POST' &&
        url.pathname === `${aboutPath('DIVI')}/lookup`
          ? busy
            ? failure(503, 'database_busy', 'The database is busy.')
            : ok(lookedUpAbout('DIVI'))
          : undefined,
      );
      await openPanel(page, 'DIVI');
      await lookUpButton(page).click();
      await expect(section(page).getByRole('alert')).toBeVisible();
      busy = false;
      await section(page)
        .getByRole('button', { name: direction.words.common.tryAgain })
        .click();
      await expect(section(page)).toContainText(
        lookedUpAbout('DIVI').description!,
      );
      expect(
        engine.actions('POST', `${aboutPath('DIVI')}/lookup`),
      ).toHaveLength(2);
    });

    test('a read that fails shows the failure with Try again', async ({
      page,
    }) => {
      let busy = true;
      await start(page, direction, (url) =>
        url.pathname === aboutPath('ACME') && busy
          ? failure(503, 'database_busy', 'The database is busy.')
          : undefined,
      );
      await openPanel(page, 'ACME');
      await expect(
        section(page).getByRole('button', {
          name: direction.words.common.tryAgain,
        }),
      ).toBeVisible();
      busy = false;
      await section(page)
        .getByRole('button', { name: direction.words.common.tryAgain })
        .click();
      await expect(section(page)).toContainText(aboutDocuments.ACME!.country!);
    });

    test('cuts a long description at ten lines with Show more and Show less, and a short one has neither', async ({
      page,
    }) => {
      await start(page, direction);
      await openPanel(page, 'ZED');
      const text = section(page).locator('p.text');
      const more = section(page).getByRole('button', { name: words.showMore });
      await expect(more).toHaveAttribute('aria-expanded', 'false');
      const cutHeight = await text.evaluate((element) => ({
        shown: element.clientHeight,
        full: element.scrollHeight,
        line: Number.parseFloat(getComputedStyle(element).lineHeight),
      }));
      expect(cutHeight.full).toBeGreaterThan(cutHeight.shown);
      expect(Math.round(cutHeight.shown / cutHeight.line)).toBe(10);
      await more.click();
      const less = section(page).getByRole('button', { name: words.showLess });
      await expect(less).toHaveAttribute('aria-expanded', 'true');
      await expect
        .poll(() => text.evaluate((element) => element.clientHeight))
        .toBe(cutHeight.full);
      await less.click();
      await expect(more).toBeVisible();
      // The same description is cut again in a narrower panel, and a short one
      // is not cut at all.
      await page.keyboard.press('Escape');
      await tickerButton(page, 'ACME').click();
      await expect(section(page)).toContainText(
        firstLine(aboutDocuments.ACME!),
      );
      await expect(
        section(page).getByRole('button', { name: words.showMore }),
      ).toHaveCount(0);
      await expect(
        section(page).getByRole('button', { name: words.showLess }),
      ).toHaveCount(0);
    });

    for (const [providerId, shown] of [
      ['sec_edgar', 'SEC EDGAR'],
      ['made_up_source', 'made_up_source'],
    ] as const)
      test(`names the source of ${providerId} from the provider names, falling back to the identifier`, async ({
        page,
      }) => {
        await start(page, direction, (url) =>
          url.pathname === aboutPath('ACME')
            ? ok({ ...aboutDocuments.ACME!, provider_id: providerId })
            : undefined,
        );
        await openPanel(page, 'ACME');
        await expect(section(page)).toContainText(
          fill(words.checked, {
            date: await instantText(
              page,
              aboutDocuments.ACME!.refreshed_at,
              locale,
            ),
            source: shown,
          }),
        );
      });

    // The identity (instrument profile) of a ticker is stored only after a
    // lookup stores it; the two lookups answer as the options say (D419).
    function noIdentity(
      ticker: string,
      options: { identity?: () => Reply; about?: () => Reply } = {},
    ): Handler {
      let stored = false;
      return (url, request) => {
        const profile = `/v1/instrument-profiles/${ticker}`;
        if (url.pathname === profile && request.method === 'GET' && !stored)
          return failure(
            404,
            'instrument_profile_not_found',
            'No profile is stored.',
          );
        if (url.pathname === `${profile}/lookup` && request.method === 'POST') {
          const reply = options.identity?.() ?? ok(lookedUp(ticker));
          if (reply.status === 200) stored = true;
          return reply;
        }
        if (
          url.pathname === `${aboutPath(ticker)}/lookup` &&
          request.method === 'POST'
        )
          return options.about?.();
        return undefined;
      };
    }
    const identityLookups = (
      engine: Awaited<ReturnType<typeof mockEngine>>,
      ticker: string,
    ) => engine.actions('POST', `/v1/instrument-profiles/${ticker}/lookup`);
    const detailsLookups = (
      engine: Awaited<ReturnType<typeof mockEngine>>,
      ticker: string,
    ) => engine.actions('POST', `${aboutPath(ticker)}/lookup`);
    const identityLine = () => lookedUp('DIVI').instrument_name!;

    test('with no identity stored, one press fills the identity and the company details', async ({
      page,
    }) => {
      const engine = await start(page, direction, noIdentity('DIVI'));
      await openPanel(page, 'DIVI');
      await expect(panel(page)).not.toContainText(identityLine());
      await lookUpButton(page).click();
      await expect(panel(page)).toContainText(identityLine());
      await expect(section(page)).toContainText(
        lookedUpAbout('DIVI').description!,
      );
      expect(identityLookups(engine, 'DIVI')).toHaveLength(1);
      expect(detailsLookups(engine, 'DIVI')).toHaveLength(1);
      // The identity's own button is gone, the details' became "Check again".
      await expect(checkAgainButton(page)).toBeVisible();
      await expect(panel(page).getByRole('alert')).toHaveCount(0);
    });

    test('an identity lookup that fails does not stop the company details, and each has its own Try again', async ({
      page,
    }) => {
      let busy = true;
      const engine = await start(
        page,
        direction,
        noIdentity('DIVI', {
          identity: () =>
            busy
              ? failure(503, 'database_busy', 'The database is busy.')
              : ok(lookedUp('DIVI')),
        }),
      );
      await openPanel(page, 'DIVI');
      await lookUpButton(page).click();
      await expect(section(page)).toContainText(
        lookedUpAbout('DIVI').description!,
      );
      // The failure shows in the panel, outside the section.
      await expect(panel(page).getByRole('alert')).toHaveCount(1);
      await expect(section(page).getByRole('alert')).toHaveCount(0);
      busy = false;
      await panel(page)
        .getByRole('button', { name: direction.words.common.tryAgain })
        .click();
      await expect(panel(page)).toContainText(identityLine());
      expect(identityLookups(engine, 'DIVI')).toHaveLength(2);
      expect(detailsLookups(engine, 'DIVI')).toHaveLength(1);
    });

    test('a company details lookup that fails does not stop the identity, and each has its own Try again', async ({
      page,
    }) => {
      let busy = true;
      const engine = await start(
        page,
        direction,
        noIdentity('DIVI', {
          about: () =>
            busy
              ? failure(503, 'database_busy', 'The database is busy.')
              : ok(lookedUpAbout('DIVI')),
        }),
      );
      await openPanel(page, 'DIVI');
      await lookUpButton(page).click();
      await expect(panel(page)).toContainText(identityLine());
      await expect(section(page).getByRole('alert')).toBeVisible();
      busy = false;
      await section(page)
        .getByRole('button', { name: direction.words.common.tryAgain })
        .click();
      await expect(section(page)).toContainText(
        lookedUpAbout('DIVI').description!,
      );
      expect(identityLookups(engine, 'DIVI')).toHaveLength(1);
      expect(detailsLookups(engine, 'DIVI')).toHaveLength(2);
    });

    test('with an identity stored, the button looks up company details only', async ({
      page,
    }) => {
      const engine = await start(page, direction);
      await openPanel(page, 'DIVI');
      await lookUpButton(page).click();
      await expect(section(page)).toContainText(
        lookedUpAbout('DIVI').description!,
      );
      expect(detailsLookups(engine, 'DIVI')).toHaveLength(1);
      expect(identityLookups(engine, 'DIVI')).toEqual([]);
    });

    test('"Check again" makes no identity request', async ({ page }) => {
      const engine = await start(page, direction, noIdentity('ACME'));
      await openPanel(page, 'ACME');
      await checkAgainButton(page).click();
      await expect(checkAgainButton(page)).toBeVisible();
      await expect.poll(() => detailsLookups(engine, 'ACME').length).toBe(1);
      expect(identityLookups(engine, 'ACME')).toEqual([]);
    });

    test('the note sits under the heading, before the description, and links to its term', async ({
      page,
    }) => {
      await start(page, direction);
      await openPanel(page, 'ACME');
      const note = section(page).getByRole('button', {
        name: words.currentNote,
        exact: true,
      });
      await expect(note).toBeVisible();
      const order = await section(page).evaluate((element) =>
        [...element.children].slice(0, 2).map((child) => child.tagName),
      );
      // The heading, then the note's paragraph.
      expect(order).toEqual(['H3', 'P']);
      const noteFirst = await section(page).evaluate((element, text) => {
        const found = [...element.querySelectorAll('button')].find(
          (button) => button.textContent?.trim() === text,
        );
        const description = element.querySelector('p.text');
        return (
          found !== undefined &&
          description !== null &&
          Boolean(
            found.compareDocumentPosition(description) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          )
        );
      }, words.currentNote);
      expect(noteFirst).toBe(true);
      await note.click();
      await expect(section(page)).toHaveCount(0);
      await expect(panel(page).getByRole('heading')).toBeVisible();
    });

    test('a panel opened for a saved run keeps the run’s identity apart and reads today’s company details under Current details', async ({
      page,
    }) => {
      const engine = await start(page, direction);
      await page
        .getByRole('navigation', { name: en.nav.label })
        .getByRole('link', { name: direction.words.nav.runs })
        .click();
      await page
        .getByRole('row')
        .filter({ hasText: 'ZED' })
        .getByRole('button', { name: 'ZED' })
        .click();
      await expect(panel(page)).toContainText('Zed Holdings');
      await expect(
        panel(page).getByRole('heading', {
          name: direction.words.tickerDetails.current.heading,
        }),
      ).toBeVisible();
      // The details are read from the engine's store; nothing is looked up.
      await expect(panel(page)).toContainText(words.heading);
      expect(
        engine.requests.filter(
          (r) =>
            r.method !== 'GET' && r.url.pathname.includes('/company-about'),
        ),
      ).toEqual([]);
    });
  });
}
