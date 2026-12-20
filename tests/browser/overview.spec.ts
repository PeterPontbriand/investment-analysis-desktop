// The Overview (GUI.5j, D562 to D575): the start screen, its two panels, their
// links and empty lines, its failure state, the reload when a refresh ends,
// and the record's facts on the comparison and Refreshes screens. Each test
// runs left to right and right to left, against the engine mock.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, type Handler } from './engine-mock.ts';
import { advance, openApp } from './refresh-helpers.ts';
import { coreRefreshId, comparisons } from '../fixtures/api/compare.ts';
import {
  coreId,
  dividendsId,
  refreshes,
  watchlists,
} from '../fixtures/api/data.ts';
import { termDocument } from '../fixtures/api/help.ts';
import { job, scriptedJob, summary, totals } from '../fixtures/api/refresh.ts';
import { failure, ok } from '../fixtures/api/server.ts';
import type { components } from '../../src/api/schema.ts';
import en from '../../src/locales/en.json' with { type: 'json' };
import ar from '../fixtures/locales/ar-XB.json' with { type: 'json' };

type Schemas = components['schemas'];
type RefreshItem = Schemas['RefreshSummaryItemDocument'];
type ScheduleItem = Schemas['ScheduleDocument'];

// A schedule of Dividends whose latest due time the engine reached too late.
const skippedDividends: ScheduleItem = {
  schema_version: 2,
  watchlist_id: dividendsId,
  watchlist_name: 'Dividends',
  days: ['sat'],
  local_time: '09:00',
  time_zone: 'America/Toronto',
  next_run_at: '2026-11-07T14:00:00Z',
  last_due_at: '2026-11-01T13:00:00Z',
  last_due_result: 'skipped_late',
  last_refresh_id: null,
};

const directions = [
  { name: 'left to right', dir: 'ltr', words: en },
  { name: 'right to left', dir: 'rtl', words: ar },
] as const;
type Direction = (typeof directions)[number];

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const main = (page: Page) => page.getByRole('main');
const recent = (page: Page, direction: Direction) =>
  main(page).getByRole('region', {
    name: direction.words.overview.recent.heading,
  });
const toCheck = (page: Page, direction: Direction) =>
  main(page).getByRole('region', {
    name: direction.words.overview.check.heading,
  });
const sidebar = (page: Page, direction: Direction) =>
  page.getByRole('navigation', { name: direction.words.nav.label });

const termName = (id: string) => termDocument(id)!.name;

// The "Why" sentence (D591) of a row: its first reason and the number of
// other reasons, filled in as the catalog's forms say.
function whySentence(
  words: Direction['words'],
  reason: string,
  others: number,
): string {
  const why = words.overview.check.why;
  if (others === 0) return why.one.replace('{reason}', reason);
  const form = why.more.split(' | ')[others === 1 ? 0 : 1]!;
  return form.replace('{reason}', reason).replace('{count}', String(others));
}

// The Core refresh of the fixtures, stopped with three entries not started,
// and a newer refresh of Dividends in which every entry completed.
const stoppedCore: RefreshItem = {
  ...refreshes[0]!,
  refresh_id: coreRefreshId,
  origin: 'schedule',
  origin_kind: 'schedule',
  started_at: '2026-10-30T17:57:00+00:00',
  ended_at: '2026-10-30T18:03:00+00:00',
  end_state: 'stopped',
  entry_count: 15,
  unexpected_problem_count: 0,
  not_started_count: 3,
};
const completedDividends: RefreshItem = {
  ...refreshes[1]!,
  refresh_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  watchlist_id: dividendsId,
  watchlist_name: 'Dividends',
  first_completed_at: '2026-10-31T13:15:00+00:00',
  last_completed_at: '2026-10-31T13:15:30+00:00',
  origin: 'desktop',
  origin_kind: 'client',
  started_at: '2026-10-31T13:14:00+00:00',
  ended_at: '2026-10-31T13:16:00+00:00',
  end_state: 'completed',
  entry_count: 3,
  unexpected_problem_count: 0,
  not_started_count: 0,
};

const withLatest = (latest: Record<string, RefreshItem>) => ({
  ...watchlists,
  items: watchlists.items.map((item) => ({
    ...item,
    latest_refresh: latest[item.watchlist_id] ?? null,
  })),
});

// The engine's answers for the two panels.
function panels(
  items: RefreshItem[],
  latest: Record<string, RefreshItem>,
  schedules: ScheduleItem[] = [],
): Handler {
  return (url, request) => {
    if (request.method !== 'GET') return undefined;
    if (url.pathname === '/v1/refreshes')
      return ok({ schema_version: 3, has_more: false, items });
    if (url.pathname === '/v1/schedules')
      return ok({ schema_version: 3, has_more: false, items: schedules });
    if (url.pathname === '/v1/watchlists') return ok(withLatest(latest));
    if (url.pathname === `/v1/refreshes/${coreRefreshId}/compare`)
      return ok({
        ...comparisons[coreRefreshId]!,
        end_state: 'stopped',
        unexpected_problem_count: 0,
        not_started_count: 3,
      });
    return undefined;
  };
}

const filled = {
  items: [completedDividends, stoppedCore],
  latest: { [coreId]: stoppedCore, [dividendsId]: completedDividends },
};

async function start(page: Page, direction: Direction, handler?: Handler) {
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
  const engine = await mockEngine(page, handler);
  await page.goto(engineUrl);
  await expect(page.locator('html')).toHaveAttribute('dir', direction.dir);
  return engine;
}

for (const direction of directions) {
  const words = direction.words;

  test.describe(`the Overview, ${direction.name}`, () => {
    test('is the start screen, after Getting started in the sidebar (D569)', async ({
      page,
    }) => {
      await start(page, direction, panels(filled.items, filled.latest));
      await expect(h1(page)).toHaveText(words.nav.overview);
      const links = sidebar(page, direction).getByRole('link');
      await expect(links.nth(0)).toHaveText(words.nav.gettingStarted);
      await expect(links.nth(1)).toHaveText(words.nav.overview);
      await expect(links.nth(2)).toHaveText(words.nav.analyze);
    });

    test('lists the recent refreshes with their facts and links (D564, D566)', async ({
      page,
    }) => {
      const engine = await start(
        page,
        direction,
        panels(filled.items, filled.latest),
      );
      const panel = recent(page, direction);
      const rows = panel.locator('tbody tr');
      await expect(rows).toHaveCount(2);
      await expect(rows.nth(0)).toContainText('Dividends');
      await expect(rows.nth(1)).toContainText('Core (as it was)');
      // The stopped refresh shows its entries not started and its end state.
      await expect(rows.nth(1)).toContainText(words.overview.notStarted);
      await expect(rows.nth(1)).toContainText(termName('refresh-stopped'));
      // The end state is a pill, as the outcomes are.
      await expect(
        rows.nth(1).locator('.pill', { hasText: termName('refresh-stopped') }),
      ).toHaveCount(1);
      // The completed one shows no end state.
      await expect(rows.nth(0)).not.toContainText(
        termName('refresh-completed'),
      );
      // Who started each refresh, in short words that open the engine's term
      // (D566).
      await expect(
        panel.getByRole('columnheader', {
          name: words.overview.columns.startedBy,
        }),
      ).toBeVisible();
      await expect(
        rows.nth(0).locator('[data-term-id="refresh-origin-client"]'),
      ).toHaveText(words.overview.origin.client);
      await expect(
        rows.nth(1).locator('[data-term-id="refresh-origin-schedule"]'),
      ).toHaveText(words.overview.origin.schedule);
      expect(
        engine
          .paths('/v1/refreshes')
          .every((url) => url.searchParams.get('limit') === '5'),
      ).toBe(true);
      await panel
        .getByRole('button', { name: words.overview.recent.all })
        .click();
      await expect(h1(page)).toHaveText(words.nav.refreshes);
      // The Refreshes screen shows the end state beside the time (D571).
      await expect(main(page).locator('tbody tr').nth(1)).toContainText(
        termName('refresh-stopped'),
      );
    });

    test('lists the watchlists to check, and opens the watchlist and the comparison (D565, D567, D571)', async ({
      page,
    }) => {
      await start(page, direction, panels(filled.items, filled.latest));
      const panel = toCheck(page, direction);
      const rows = panel.locator('tbody tr');
      await expect(rows).toHaveCount(1);
      await expect(panel).toContainText(words.overview.check.intro);
      await expect(rows.nth(0)).toContainText('Core');
      await expect(rows.nth(0)).toContainText(termName('refresh-stopped'));
      // Why it is listed: stopped first, then its failed result and its
      // entries not started (D591).
      const sentence = whySentence(words, words.overview.check.why.stopped, 2);
      await expect(rows.nth(0)).toContainText(sentence);
      await expect(
        rows.nth(0).getByRole('link', { name: sentence }),
      ).toHaveAttribute('href', new RegExp(coreRefreshId));
      await rows.nth(0).getByRole('link').nth(1).click();
      await expect(h1(page)).toContainText('Core (as it was)');
      // The comparison names how the refresh ended and its entries not started.
      await expect(main(page)).toContainText(termName('refresh-stopped'));
      await expect(main(page)).toContainText(words.overview.notStarted);
      await sidebar(page, direction)
        .getByRole('link', { name: words.nav.overview })
        .click();
      await toCheck(page, direction)
        .locator('tbody tr')
        .nth(0)
        .getByRole('link', { name: 'Core' })
        .click();
      await expect(h1(page)).toHaveText('Core');
    });

    test('lists a watchlist whose scheduled refresh did not run, with its due time and result (D565 (d), D567)', async ({
      page,
    }) => {
      await start(
        page,
        direction,
        panels(filled.items, filled.latest, [skippedDividends]),
      );
      const rows = toCheck(page, direction).locator('tbody tr');
      await expect(rows).toHaveCount(2);
      // Its due time is newer than the Core refresh, so it comes first.
      await expect(rows.nth(0)).toContainText('Dividends');
      // The missed refresh is a pill among the outcomes, and the schedule
      // started it.
      await expect(
        rows
          .nth(0)
          .locator('.pill', { hasText: words.overview.due.skipped_late }),
      ).toHaveCount(1);
      await expect(
        rows.nth(0).locator('[data-term-id="schedule-due-skipped-late"]'),
      ).toHaveCount(1);
      await expect(
        rows.nth(0).locator('[data-term-id="refresh-origin-schedule"]'),
      ).toHaveText(words.overview.origin.schedule);
      await expect(rows.nth(0)).toContainText(
        words.overview.check.why.missed.split('{time}')[0]!.trim(),
      );
      // A missed scheduled refresh has no refresh to link to (D591).
      await expect(
        rows.nth(0).getByRole('link', {
          name: new RegExp(
            words.overview.check.why.missed
              .split('{time}')[0]!
              .trim()
              .replace(/[[\]]/g, '\\$&'),
          ),
        }),
      ).toHaveCount(0);
      await expect(rows.nth(1)).toContainText('Core');
    });

    test('lists a missed scheduled refresh of a watchlist with no refresh yet', async ({
      page,
    }) => {
      await start(
        page,
        direction,
        panels([], {}, [
          { ...skippedDividends, last_due_result: 'not_started' },
        ]),
      );
      await expect(recent(page, direction)).toContainText(
        words.overview.recent.empty,
      );
      const rows = toCheck(page, direction).locator('tbody tr');
      await expect(rows).toHaveCount(1);
      await expect(rows.nth(0)).toContainText(words.overview.check.noRefresh);
      await expect(
        rows
          .nth(0)
          .locator('.pill', { hasText: words.overview.due.not_started }),
      ).toHaveCount(1);
    });

    test('draws each table as one panel, never inside another panel, as the watchlist screen does', async ({
      page,
    }) => {
      await start(page, direction, panels(filled.items, filled.latest));
      await expect(recent(page, direction).locator('table')).toBeVisible();
      await expect(main(page).locator('.panel .panel')).toHaveCount(0);
      await expect(main(page).locator('.panel table')).toHaveCount(2);
      await toCheck(page, direction)
        .getByRole('link', { name: 'Core', exact: true })
        .click();
      await expect(h1(page)).toHaveText('Core');
      await expect(main(page).locator('table').nth(1)).toBeVisible();
      await expect(main(page).locator('.panel .panel')).toHaveCount(0);
    });

    test('shows the watchlists to check above the recent refreshes', async ({
      page,
    }) => {
      await start(page, direction, panels(filled.items, filled.latest));
      await expect(recent(page, direction).locator('table')).toBeVisible();
      const headings = main(page).getByRole('heading', { level: 2 });
      await expect(headings).toHaveText([
        words.overview.check.heading,
        words.overview.recent.heading,
      ]);
    });

    test('shows every watchlist to check, a page at a time', async ({
      page,
    }) => {
      const many = Array.from({ length: 51 }, (_, index) => ({
        ...watchlists.items[0]!,
        watchlist_id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
        display_name: `List ${index + 1}`,
        latest_refresh: stoppedCore,
      }));
      await start(page, direction, (url, request) => {
        if (request.method === 'GET' && url.pathname === '/v1/watchlists')
          return ok({ ...watchlists, items: many });
        return panels([stoppedCore], {})(url, request);
      });
      const panel = toCheck(page, direction);
      const rows = panel.locator('tbody tr');
      await expect(rows).toHaveCount(50);
      await panel.getByRole('button', { name: words.common.showMore }).click();
      await expect(rows).toHaveCount(51);
      await expect(
        panel.getByRole('button', { name: words.common.showMore }),
      ).toHaveCount(0);
    });

    test('leaves out a watchlist whose only results are unavailable or not applicable (D590)', async ({
      page,
    }) => {
      const unavailableDividends: RefreshItem = {
        ...completedDividends,
        outcome_counts: {
          completed: 1,
          unavailable: 80,
          not_applicable: 13,
          failed: 0,
        },
      };
      await start(
        page,
        direction,
        panels([unavailableDividends], { [dividendsId]: unavailableDividends }),
      );
      const panel = toCheck(page, direction);
      await expect(panel).toContainText(words.overview.check.empty);
      await expect(panel).not.toContainText(words.overview.check.intro);
      await expect(panel.locator('table')).toHaveCount(0);
    });

    test('says when every latest refresh completed every entry (D567)', async ({
      page,
    }) => {
      await start(
        page,
        direction,
        panels([completedDividends], { [dividendsId]: completedDividends }),
      );
      await expect(toCheck(page, direction)).toContainText(
        words.overview.check.empty,
      );
    });

    test('says when there is no refresh yet, and leaves out the second panel (D566, D567)', async ({
      page,
    }) => {
      await start(page, direction, panels([], {}));
      const panel = recent(page, direction);
      await expect(panel).toContainText(words.overview.recent.empty);
      await panel
        .getByRole('button', { name: words.overview.recent.openWatchlists })
        .click();
      await expect(h1(page)).toHaveText(words.nav.watchlists);
      await sidebar(page, direction)
        .getByRole('link', { name: words.nav.overview })
        .click();
      await expect(recent(page, direction)).toBeVisible();
      await expect(toCheck(page, direction)).toHaveCount(0);
    });
  });
}

test.describe('the Overview, failure state', () => {
  test.use({ allowedHttpStatuses: [503] });

  test('shows one failure state and loads again on Try again (D568)', async ({
    page,
  }) => {
    let fail = true;
    const items = filled.items;
    await start(page, directions[0], (url, request) =>
      fail && url.pathname === '/v1/refreshes'
        ? failure(503, 'database_busy', 'Run the command to clear it.')
        : panels(items, filled.latest)(url, request),
    );
    await expect(h1(page)).toHaveText(en.nav.overview);
    const retry = main(page).getByRole('button', { name: en.common.tryAgain });
    await expect(retry).toBeVisible();
    fail = false;
    await retry.click();
    await expect(recent(page, directions[0]).locator('tbody tr')).toHaveCount(
      2,
    );
  });
});

test.describe('the Overview, a refresh that runs', () => {
  test('starts a refresh of a watchlist to check and opens its progress (D592)', async ({
    page,
  }) => {
    const script = scriptedJob([{ totals: totals(4, 1, 0) }]);
    const engine = await openApp(
      page,
      script,
      panels(filled.items, filled.latest),
    );
    await sidebar(page, directions[0])
      .getByRole('link', { name: en.nav.overview })
      .click();
    await toCheck(page, directions[0])
      .locator('tbody tr')
      .nth(0)
      .getByRole('button', { name: en.refresh.now })
      .click();
    await expect(h1(page)).not.toHaveText(en.nav.overview);
    expect(
      (await engine.recordedActions('POST', '/v1/refreshes'))[0]?.body,
    ).toEqual({ watchlist_id: coreId });
    expect(engine.rejected).toEqual([]);
  });

  test('links a running refresh to its progress and loads again when it ends (D570)', async ({
    page,
  }) => {
    const running: RefreshItem = {
      ...stoppedCore,
      ended_at: null,
      end_state: null,
      unexpected_problem_count: null,
      not_started_count: null,
    };
    const script = scriptedJob([
      { totals: totals(4, 1, 0) },
      {
        state: 'completed',
        totals: totals(4, 4, 4),
        summary: summary({
          completed: 4,
          unavailable: 0,
          not_applicable: 0,
          failed: 0,
        }),
      },
    ]);
    const engine = await openApp(
      page,
      script,
      panels([running], { [coreId]: running }),
      ok(job({ origin: 'schedule', totals: totals(4, 1, 0) })),
    );
    await sidebar(page, directions[0])
      .getByRole('link', { name: en.nav.overview })
      .click();
    const row = recent(page, directions[0]).locator('tbody tr').nth(0);
    await expect(
      row.getByRole('link', { name: en.refresh.runningTag }),
    ).toBeVisible();
    const before = engine.paths('/v1/refreshes').length;
    await advance(page, script, 2);
    await expect
      .poll(() => engine.paths('/v1/refreshes').length)
      .toBeGreaterThan(before);
  });
});
