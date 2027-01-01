// The schedule panel and summary line of the watchlist screen and the next scheduled refresh in
// the watchlists list (GUI.7b), against a mock engine that keeps the schedules
// between requests.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  engineUrl,
  mockEngine,
  type Handler,
  showWatchlists,
} from './engine-mock.ts';
import { workspaceKey } from './engine-world.ts';
import { instantText } from './expected-text.ts';
import { coreId, workspacesDocument } from '../fixtures/api/data.ts';
import { failure, ok } from '../fixtures/api/server.ts';
import type { components } from '../../src/api/schema.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

type ScheduleDocument = components['schemas']['ScheduleDocument'];

// The zone the browser tests run in (playwright.config.ts).
const computerZone = 'America/Toronto';
const nextRun = '2026-12-14T23:30:00Z';
const changedRun = '2026-12-16T14:00:00Z';

const coreSchedule: ScheduleDocument = {
  schema_version: 2,
  watchlist_id: coreId,
  watchlist_name: 'Core',
  days: ['mon', 'fri'],
  local_time: '18:30',
  time_zone: computerZone,
  next_run_at: nextRun,
  last_due_at: null,
  last_due_result: null,
  last_refresh_id: null,
};

// The engine's schedules, by watchlist; a PUT answers with `next_run_at` set to
// `changedRun`, and a zone named "Mars/Base" is refused as the engine does.
function schedulesHandler(stored: Map<string, ScheduleDocument>): Handler {
  return (url, { method, body }) => {
    if (url.pathname === '/v1/schedules' && method === 'GET')
      return ok({
        schema_version: 3,
        items: [...stored.values()],
        has_more: false,
      });
    const one = /^\/v1\/watchlists\/([^/]+)\/schedule$/.exec(url.pathname);
    if (one === null) return undefined;
    const id = one[1] ?? '';
    if (method === 'PUT') {
      const request = body as {
        days: string[];
        local_time: string;
        time_zone: string;
      };
      if (request.time_zone === 'Mars/Base') {
        const refusal = failure(
          400,
          'invalid_parameter',
          "time_zone 'Mars/Base' is not a time zone name.",
        );
        return {
          ...refusal,
          body: {
            ...(refusal.body as object),
            parameters: ['time_zone'],
            errors: [
              {
                rule: 'schedule.time_zone_unknown',
                parameters: ['time_zone'],
                arguments: { argument: "'Mars/Base'" },
                message: "time_zone 'Mars/Base' is not a time zone name.",
                template: '{time_zone} {argument} is not a time zone name.',
              },
            ],
          },
        };
      }
      const document: ScheduleDocument = {
        schema_version: 2,
        watchlist_id: id,
        watchlist_name: 'Core',
        ...request,
        next_run_at: changedRun,
        last_due_at: null,
        last_due_result: null,
        last_refresh_id: null,
      };
      stored.set(id, document);
      return ok(document);
    }
    if (method === 'DELETE') {
      const document = stored.get(id);
      if (document === undefined)
        return failure(404, 'schedule_not_found', 'No schedule.');
      stored.delete(id);
      return ok(document);
    }
    return undefined;
  };
}

async function open(
  page: Page,
  stored: Map<string, ScheduleDocument>,
  extra: Handler = () => undefined,
) {
  const schedules = schedulesHandler(stored);
  const engine = await mockEngine(
    page,
    async (url, request) =>
      (await extra(url, request)) ?? schedules(url, request),
  );
  await page.goto(engineUrl);
  await showWatchlists(page);
  return engine;
}

async function openCore(page: Page) {
  await page.getByRole('link', { name: 'Core' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Core');
}

const scheduleButton = (page: Page) =>
  page.getByRole('button', { name: en.schedule.open, exact: true });

// Opens the schedule panel from the title row.
async function openPanel(page: Page) {
  await scheduleButton(page).click();
  const panel = page.getByRole('region', {
    name: en.schedule.title.replace('{name}', 'Core'),
  });
  await expect(panel).toBeVisible();
  return panel;
}

// The screen's notification block, under the title row (SCREEN_LAYOUT), which
// shows what a save or a removal did.
const notice = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: text });

// The start of the summary line, before the schedule's days.
const summaryStart = en.schedule.summary.split('{days}')[0]!.trim();

// The summary line of a stored schedule, with the next refresh as the browser
// under test formats it (expected-text.ts).
const summaryText = async (
  page: Page,
  days: string,
  time: string,
  zone: string,
  instant: string,
) =>
  en.schedule.summary
    .replace('{days}', days)
    .replace('{time}', time)
    .replace('{zone}', zone)
    .replace('{date}', await instantText(page, instant, 'en-US'));

test.describe('the schedule panel', () => {
  // The refused time zone is answered with a 400, which the browser logs.
  test.use({ allowedHttpStatuses: [400] });

  test('sets a schedule for a watchlist that has none', async ({ page }) => {
    const stored = new Map<string, ScheduleDocument>();
    const engine = await open(page, stored);
    await openCore(page);
    // No schedule: no summary line.
    await expect(page.getByText(summaryStart)).toHaveCount(0);
    const panel = await openPanel(page);
    await expect(panel.getByText(en.schedule.note)).toBeVisible();
    await expect(
      panel.getByRole('button', { name: en.schedule.remove }),
    ).toHaveCount(0);
    // The time zone starts as the computer's.
    await expect(panel.getByLabel(en.schedule.timeZone)).toHaveValue(
      computerZone,
    );
    const days = panel.getByRole('group', { name: en.schedule.days });
    await expect(days.getByRole('checkbox')).toHaveCount(7);
    // The days are in week order, Monday first, named for the locale.
    await expect(days.getByRole('checkbox').first()).toHaveAccessibleName(
      'Monday',
    );
    await expect(days.getByRole('checkbox').first()).toBeFocused();
    await days.getByRole('checkbox', { name: 'Wednesday' }).check();
    await days.getByRole('checkbox', { name: 'Monday' }).check();
    await panel.getByLabel(en.schedule.time, { exact: true }).fill('09:00');
    await panel.getByRole('button', { name: en.schedule.save }).click();
    await expect(panel).toHaveCount(0);
    await expect(notice(page, en.schedule.saved)).toBeVisible();
    await expect(
      page.getByText(
        await summaryText(
          page,
          'Monday, Wednesday',
          '9:00 AM',
          computerZone,
          changedRun,
        ),
      ),
    ).toBeVisible();
    await expect(scheduleButton(page)).toBeFocused();
    const [put] = await engine.recordedActions(
      'PUT',
      `/v1/watchlists/${coreId}/schedule`,
    );
    expect(put?.body).toEqual({
      days: ['mon', 'wed'],
      local_time: '09:00',
      time_zone: computerZone,
    });
    expect(engine.rejected).toEqual([]);
  });

  test('shows the stored schedule and changes it', async ({ page }) => {
    const stored = new Map([[coreId, coreSchedule]]);
    const engine = await open(page, stored);
    await openCore(page);
    await expect(
      page.getByText(
        await summaryText(
          page,
          'Monday, Friday',
          '6:30 PM',
          computerZone,
          nextRun,
        ),
      ),
    ).toBeVisible();
    const panel = await openPanel(page);
    const days = panel.getByRole('group', { name: en.schedule.days });
    await expect(days.getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    await expect(days.getByRole('checkbox', { name: 'Friday' })).toBeChecked();
    await expect(
      days.getByRole('checkbox', { name: 'Tuesday' }),
    ).not.toBeChecked();
    await expect(
      panel.getByLabel(en.schedule.time, { exact: true }),
    ).toHaveValue('18:30');
    await days.getByRole('checkbox', { name: 'Friday' }).uncheck();
    await panel.getByLabel(en.schedule.timeZone).selectOption('UTC');
    await panel.getByRole('button', { name: en.schedule.save }).click();
    await expect(notice(page, en.schedule.saved)).toBeVisible();
    const [put] = await engine.recordedActions(
      'PUT',
      `/v1/watchlists/${coreId}/schedule`,
    );
    expect(put?.body).toEqual({
      days: ['mon'],
      local_time: '18:30',
      time_zone: 'UTC',
    });
    expect(engine.rejected).toEqual([]);
  });

  test('removes the schedule after a confirmation', async ({ page }) => {
    const stored = new Map([[coreId, coreSchedule]]);
    const engine = await open(page, stored);
    await openCore(page);
    let panel = await openPanel(page);
    await panel.getByRole('button', { name: en.schedule.remove }).click();
    const confirm = page.getByRole('dialog', {
      name: en.schedule.removeTitle.replace('{name}', 'Core'),
    });
    await expect(confirm.getByText(en.schedule.removeStarted)).toBeVisible();
    // Cancel goes back to the fields and sends nothing.
    await confirm.getByRole('button', { name: en.actions.cancel }).click();
    panel = page.getByRole('region', {
      name: en.schedule.title.replace('{name}', 'Core'),
    });
    await expect(panel.getByRole('checkbox', { name: 'Monday' })).toBeFocused();
    expect(
      engine.actions('DELETE', `/v1/watchlists/${coreId}/schedule`),
    ).toHaveLength(0);
    await panel.getByRole('button', { name: en.schedule.remove }).click();
    await confirm
      .getByRole('button', { name: en.schedule.removeAction })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(panel).toHaveCount(0);
    await expect(notice(page, en.schedule.removed)).toBeVisible();
    await expect(page.getByText(summaryStart)).toHaveCount(0);
    await expect(scheduleButton(page)).toBeFocused();
    await engine.recordedActions('DELETE', `/v1/watchlists/${coreId}/schedule`);
    expect(stored.size).toBe(0);
  });

  test('asks for a day and a time before it sends anything, and Cancel sends nothing', async ({
    page,
  }) => {
    const engine = await open(page, new Map());
    await openCore(page);
    const panel = await openPanel(page);
    const save = panel.getByRole('button', { name: en.schedule.save });
    await save.click();
    await expect(panel.getByRole('alert')).toHaveText(en.schedule.daysRequired);
    const days = panel.getByRole('group', { name: en.schedule.days });
    await expect(days.getByRole('checkbox', { name: 'Monday' })).toBeFocused();
    await days.getByRole('checkbox', { name: 'Monday' }).check();
    await expect(panel.getByRole('alert')).toHaveCount(0);
    await save.click();
    await expect(panel.getByRole('alert')).toHaveText(en.schedule.timeRequired);
    await expect(
      panel.getByLabel(en.schedule.time, { exact: true }),
    ).toBeFocused();
    await panel.getByRole('button', { name: en.actions.cancel }).click();
    await expect(panel).toHaveCount(0);
    await expect(scheduleButton(page)).toBeFocused();
    // A press elsewhere does not close a form with an action.
    await openPanel(page);
    await page.getByRole('heading', { level: 1 }).click();
    await expect(panel).toBeVisible();
    await scheduleButton(page).click();
    await expect(panel).toHaveCount(0);
    // Escape closes it too.
    await openPanel(page);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    expect(
      engine.actions('PUT', `/v1/watchlists/${coreId}/schedule`),
    ).toHaveLength(0);
  });

  test('says when the engine does not know the time zone', async ({ page }) => {
    const stored = new Map([
      [coreId, { ...coreSchedule, time_zone: 'Mars/Base' }],
    ]);
    const engine = await open(page, stored);
    await openCore(page);
    const panel = await openPanel(page);
    // The stored zone is offered even though the webview does not know it.
    await expect(panel.getByLabel(en.schedule.timeZone)).toHaveValue(
      'Mars/Base',
    );
    await panel.getByRole('button', { name: en.schedule.save }).click();
    await expect(panel.getByRole('alert')).toHaveText(en.schedule.zoneUnknown);
    await expect(panel.getByLabel(en.schedule.timeZone)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await engine.recordedActions('PUT', `/v1/watchlists/${coreId}/schedule`);
  });
});

test.describe('the watchlists list', () => {
  test('shows the next scheduled refresh of each watchlist', async ({
    page,
  }) => {
    await open(page, new Map([[coreId, coreSchedule]]));
    const header = page.getByRole('columnheader', {
      name: en.watchlists.columns.nextRefresh,
    });
    await expect(header).toBeVisible();
    const core = page.getByRole('row').filter({ hasText: 'Core' });
    await expect(core).toContainText(await instantText(page, nextRun, 'en-US'));
    const dividends = page.getByRole('row').filter({ hasText: 'Dividends' });
    await expect(dividends.getByRole('cell').last()).toHaveText(
      en.common.noValue,
    );
  });
});

test.describe('a sample workspace', () => {
  test('shows no schedule button and no list column', async ({ page }) => {
    await page.addInitScript(
      ([key, name]) => localStorage.setItem(key!, name!),
      [workspaceKey, 'sample'],
    );
    const engine = await open(
      page,
      new Map([[coreId, coreSchedule]]),
      (url, { method }) =>
        url.pathname === '/v1/workspaces' && method === 'GET'
          ? ok(workspacesDocument(['sample']))
          : undefined,
    );
    await expect(page.getByRole('link', { name: 'Core' })).toBeVisible();
    await expect(
      page.getByRole('columnheader', {
        name: en.watchlists.columns.nextRefresh,
      }),
    ).toHaveCount(0);
    await openCore(page);
    await expect(page.getByText(en.schedule.sampleOnly)).toBeVisible();
    await expect(scheduleButton(page)).toHaveCount(0);
    expect(engine.paths('/v1/schedules')).toHaveLength(0);
  });
});
