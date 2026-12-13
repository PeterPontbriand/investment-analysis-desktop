// The schedule panel against a real engine (GUI.7b): what the panel saves is
// the schedule the engine then serves, the next scheduled refresh the panel
// and the watchlists list show is the engine's `next_run_at`, and Remove
// deletes the engine's schedule. No provider is reached. The test makes its
// own watchlist and deletes it at the end. See README.md in this folder.
import type { Page } from '@playwright/test';
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

// The zone the engine tests run in (playwright.engine.config.ts).
const browserZone = 'America/Toronto';

// An instant as the application shows it, in the zone the browser runs in.
const shown = (instant: string) =>
  new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: browserZone,
  }).format(new Date(instant));

const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name });

test('the schedule panel saves, shows and removes the engine’s schedule', async ({
  page,
  engine,
}, testInfo) => {
  const name = `Schedule ${testInfo.project.name}`;
  const created = await engine.post<Schemas['WatchlistDocument']>(
    '/v1/watchlists',
    { name },
  );
  expect(created.status).toBe(201);
  const id = created.body.watchlist_id;
  const schedulePath = `/v1/watchlists/${id}/schedule`;
  try {
    await openApp(page, engine);
    await navLink(page, en.nav.watchlists).click();
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    const panel = page.getByRole('region', { name: en.schedule.heading });
    await expect(panel.getByText(en.schedule.none)).toBeVisible();

    const days = panel.getByRole('group', { name: en.schedule.days });
    await days.getByRole('checkbox', { name: 'Tuesday' }).check();
    await days.getByRole('checkbox', { name: 'Thursday' }).check();
    await panel.getByLabel(en.schedule.time, { exact: true }).fill('07:45');
    await panel.getByLabel(en.schedule.timeZone).selectOption('UTC');
    await panel.getByRole('button', { name: en.schedule.save }).click();
    await expect(panel.getByText(en.schedule.saved)).toBeVisible();

    const stored = await engine.get<Schemas['ScheduleDocument']>(schedulePath);
    expect(stored.status).toBe(200);
    expect(stored.body.days).toEqual(['tue', 'thu']);
    expect(stored.body.local_time).toBe('07:45');
    expect(stored.body.time_zone).toBe('UTC');
    const next = en.schedule.next.replace(
      '{date}',
      shown(stored.body.next_run_at),
    );
    await expect(panel.getByText(next)).toBeVisible();

    // The watchlists list shows the same next refresh.
    await navLink(page, en.nav.watchlists).click();
    await expect(
      page.getByRole('columnheader', {
        name: en.watchlists.columns.nextRefresh,
      }),
    ).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: name })).toContainText(
      shown(stored.body.next_run_at),
    );

    // Remove deletes the engine's schedule.
    await page.getByRole('link', { name, exact: true }).click();
    await panel.getByRole('button', { name: en.schedule.remove }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.schedule.removeAction })
      .click();
    await expect(panel.getByText(en.schedule.removed)).toBeVisible();
    await expect
      .poll(async () => (await engine.get(schedulePath)).status)
      .toBe(404);
  } finally {
    await engine.delete(`/v1/watchlists/${id}`);
  }
});
