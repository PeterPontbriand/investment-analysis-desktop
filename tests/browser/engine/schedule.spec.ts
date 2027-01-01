// The schedule panel against a real engine (GUI.7b): what the panel saves is
// the schedule the engine then serves, the next scheduled refresh the summary line
// and the watchlists list show is the engine's `next_run_at`, and Remove
// deletes the engine's schedule. No provider is reached. The test makes its
// own watchlist and deletes it at the end. See README.md in this folder.
import type { Page } from '@playwright/test';
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { instantText } from '../expected-text.ts';
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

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
    const openButton = page.getByRole('button', {
      name: en.schedule.open,
      exact: true,
    });
    await openButton.click();
    let panel = page.getByRole('region').filter({ has: page.locator('form') });
    const days = panel.getByRole('group', { name: en.schedule.days });
    await days.getByRole('checkbox', { name: 'Tuesday' }).check();
    await days.getByRole('checkbox', { name: 'Thursday' }).check();
    await panel.getByLabel(en.schedule.time, { exact: true }).fill('07:45');
    await panel.getByLabel(en.schedule.timeZone).selectOption('UTC');
    await panel.getByRole('button', { name: en.schedule.save }).click();
    await expect(
      page.getByRole('status').filter({ hasText: en.schedule.saved }),
    ).toBeVisible();

    const stored = await engine.get<Schemas['ScheduleDocument']>(schedulePath);
    expect(stored.status).toBe(200);
    expect(stored.body.days).toEqual(['tue', 'thu']);
    expect(stored.body.local_time).toBe('07:45');
    expect(stored.body.time_zone).toBe('UTC');
    // The summary line ends with the engine's next refresh.
    const next = await instantText(page, stored.body.next_run_at, 'en-US');
    await expect(
      page.getByText(
        en.schedule.summary
          .replace('{days}', 'Tuesday, Thursday')
          .replace('{time}', '7:45 AM')
          .replace('{zone}', 'UTC')
          .replace('{date}', next),
      ),
    ).toBeVisible();

    // The watchlists list shows the same next refresh.
    await navLink(page, en.nav.watchlists).click();
    await expect(
      page.getByRole('columnheader', {
        name: en.watchlists.columns.nextRefresh,
      }),
    ).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: name })).toContainText(
      next,
    );

    // Remove deletes the engine's schedule.
    await page.getByRole('link', { name, exact: true }).click();
    await openButton.click();
    panel = page.getByRole('region').filter({ has: page.locator('form') });
    await panel.getByRole('button', { name: en.schedule.remove }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.schedule.removeAction })
      .click();
    await expect(
      page.getByRole('status').filter({ hasText: en.schedule.removed }),
    ).toBeVisible();
    await expect
      .poll(async () => (await engine.get(schedulePath)).status)
      .toBe(404);
  } finally {
    await engine.delete(`/v1/watchlists/${id}`);
  }
});
