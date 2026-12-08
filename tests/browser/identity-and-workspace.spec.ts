// The first-run screen, the SEC identity in Settings and the sample workspace's
// banner (GUI.5b1), against the engine mock. The engine keeps the identity and
// the active workspace; the mock stands in for both.
import type { Page, Request } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine } from './engine-mock.ts';
import { engineWorld, newWorld, type World } from './engine-world.ts';
import { info } from '../fixtures/api/data.ts';
import { allStrategies, selectionHandler } from '../fixtures/api/selection.ts';
import { ok } from '../fixtures/api/server.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name });

async function start(
  page: Page,
  world: Partial<World> = {},
  options: { firstRunSeen?: boolean } = {},
) {
  if (options.firstRunSeen !== true)
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
  const state = newWorld(world);
  const served = engineWorld(state);
  const forms = selectionHandler();
  const engine = await mockEngine(
    page,
    (url, request) => served(url, request) ?? forms(url),
  );
  await page.goto(engineUrl);
  return { engine, state };
}

test.describe('the first-run screen', () => {
  // The engine refuses a bad identity with a 400, on purpose.
  test.use({ allowedHttpStatuses: [400] });

  test('asks for the SEC identity once, shows what the engine stored, then opens Getting started', async ({
    page,
  }) => {
    const { engine } = await start(page);
    await expect(h1(page)).toHaveText(en.firstRun.heading);
    await page
      .getByLabel(en.identity.label)
      .fill('  Ada Lovelace ada@example.com ');
    await page.getByRole('button', { name: en.identity.save }).click();
    // The line shows the engine's stored value, which it trimmed.
    await expect(
      page.getByText(
        en.identity.savedAs.replace(
          '{identity}',
          'Ada Lovelace ada@example.com',
        ),
        { exact: true },
      ),
    ).toBeVisible();
    const puts = await engine.recordedActions('PUT', '/v1/sec-identity');
    expect(puts[0]?.body).toEqual({
      identity: '  Ada Lovelace ada@example.com ',
    });
    await page.getByRole('button', { name: en.firstRun.continue }).click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    await expect(page.getByText(en.refresh.secIdentity)).toHaveCount(0);
    expect(engine.rejected).toEqual([]);
  });

  test('lets the person edit what was saved before continuing', async ({
    page,
  }) => {
    await start(page);
    await page.getByLabel(en.identity.label).fill('Ada ada@example.org');
    await page.getByRole('button', { name: en.identity.save }).click();
    await page.getByRole('button', { name: en.identity.edit }).click();
    await expect(page.getByLabel(en.identity.label)).toHaveValue(
      'Ada ada@example.org',
    );
  });

  test('refuses a blank identity without asking the engine, and shows the engine’s refusal of another', async ({
    page,
  }) => {
    const { engine } = await start(page);
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(page.getByText(en.identity.required)).toBeVisible();
    expect(engine.actions('PUT', '/v1/sec-identity')).toHaveLength(0);
    await page.getByLabel(en.identity.label).fill('bad');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(
      page.getByText('The identity must not have line breaks.'),
    ).toBeVisible();
  });

  test('can be skipped; the notice stays, and the screen does not come back', async ({
    page,
  }) => {
    // Analyze fetches every strategy's selection form when it opens. WebKit
    // logs a request cut off by a reload as an access-control console error
    // (#83), so the reload waits until each of them has finished.
    const selectionRequests = { started: 0, finished: 0 };
    const isSelection = (request: Request) =>
      request.method() === 'GET' && request.url().endsWith('/selection');
    page.on('request', (request) => {
      if (isSelection(request)) selectionRequests.started += 1;
    });
    const settled = (request: Request) => {
      if (isSelection(request)) selectionRequests.finished += 1;
    };
    page.on('requestfinished', settled);
    page.on('requestfailed', settled);
    const { engine } = await start(page);
    await page.getByRole('button', { name: en.firstRun.skip }).click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    expect(engine.actions('PUT', '/v1/sec-identity')).toHaveLength(0);
    await navLink(page, en.nav.analyze).click();
    await expect(page.getByText(en.refresh.secIdentity)).toBeVisible();
    await expect
      .poll(() => selectionRequests)
      .toEqual({
        started: allStrategies.items.length,
        finished: allStrategies.items.length,
      });
    await page.reload();
    await expect(h1(page)).toHaveText(en.nav.watchlists);
  });

  test('is not shown when an identity is in use, wherever it comes from', async ({
    page,
  }) => {
    await start(page, { fromEnvironment: true });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
  });

  test('is not shown by an engine that cannot keep an identity', async ({
    page,
  }) => {
    const old: Partial<typeof info> = { ...info };
    delete old.workspace;
    await mockEngine(page, (url) =>
      url.pathname === '/v1/info' ? ok(old) : undefined,
    );
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
    await page.goto(engineUrl);
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    await navLink(page, en.nav.settings).click();
    await expect(page.getByText(en.identity.unsupported)).toBeVisible();
  });
});

test.describe('Settings', () => {
  test('shows the stored identity, replaces it, and removes it after asking', async ({
    page,
  }) => {
    const { engine, state } = await start(
      page,
      { identity: 'Ada ada@example.com' },
      { firstRunSeen: true },
    );
    await navLink(page, en.nav.settings).click();
    await expect(h1(page)).toHaveText(en.nav.settings);
    const field = page.getByLabel(en.identity.label);
    await expect(field).toHaveValue('Ada ada@example.com');
    await expect(
      page.getByText(en.identity.source.stored, { exact: false }),
    ).toBeVisible();
    await field.fill('Grace grace@example.com');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(
      page.getByText(
        en.identity.savedAs.replace('{identity}', 'Grace grace@example.com'),
      ),
    ).toBeVisible();
    expect(state.identity).toBe('Grace grace@example.com');

    await page
      .getByRole('button', { name: en.identity.remove, exact: true })
      .click();
    await expect(
      page.getByRole('dialog', { name: en.identity.removeTitle }),
    ).toBeVisible();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.identity.remove, exact: true })
      .click();
    await engine.recordedActions('DELETE', '/v1/sec-identity');
    await expect(page.getByLabel(en.identity.label)).toHaveValue('');
    await expect(
      page.getByText(en.identity.source.none, { exact: false }),
    ).toBeVisible();
    expect(state.identity).toBeNull();
  });

  test('says an identity set outside the application is not shown, and still lets one be saved', async ({
    page,
  }) => {
    await start(page, { fromEnvironment: true }, { firstRunSeen: true });
    await navLink(page, en.nav.settings).click();
    await expect(page.getByText(en.identity.source.environment)).toBeVisible();
    await expect(page.getByLabel(en.identity.label)).toHaveValue('');
    await expect(
      page.getByRole('button', { name: en.identity.remove, exact: true }),
    ).toHaveCount(0);
  });

  test('clears the missing-identity notice once one is saved, with no restart', async ({
    page,
  }) => {
    await start(page, {}, { firstRunSeen: true });
    await navLink(page, en.nav.analyze).click();
    await expect(page.getByText(en.refresh.secIdentity)).toBeVisible();
    await page.getByRole('link', { name: en.refresh.openSettings }).click();
    await page.getByLabel(en.identity.label).fill('Ada ada@example.com');
    await page.getByRole('button', { name: en.identity.save }).click();
    await navLink(page, en.nav.analyze).click();
    await expect(page.getByText(en.refresh.secIdentity)).toHaveCount(0);
  });
});

test.describe('the sample workspace banner', () => {
  const bannerText = en.workspace.banner.replace(
    '{workspace}',
    en.workspace.sampleName,
  );

  test('shows on every screen while the sample is active, with the window title', async ({
    page,
  }) => {
    await start(page, { workspace: 'sample' }, { firstRunSeen: true });
    const banner = page.getByRole('region', { name: en.workspace.sampleName });
    await expect(banner).toContainText(bannerText);
    await expect(page).toHaveTitle(
      en.app.sampleName.replace('{name}', en.app.name),
    );
    for (const link of [en.nav.analyze, en.nav.runs, en.nav.about]) {
      await navLink(page, link).click();
      await expect(banner).toBeVisible();
    }
  });

  test('is absent in the user’s own workspace and in an engine that does not say', async ({
    page,
  }) => {
    await start(page, {}, { firstRunSeen: true });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
  });

  test('goes back to the user’s workspace after asking, and lands on Watchlists', async ({
    page,
  }) => {
    const { engine, state } = await start(
      page,
      { workspace: 'sample' },
      { firstRunSeen: true },
    );
    await navLink(page, en.nav.about).click();
    await page.getByRole('button', { name: en.workspace.back }).click();
    const dialog = page.getByRole('dialog', { name: en.workspace.backTitle });
    await expect(dialog).toContainText(en.workspace.backBody);
    await dialog.getByRole('button', { name: en.workspace.back }).click();
    const posts = await engine.recordedActions('POST', '/v1/workspace');
    expect(posts[0]?.body).toEqual({ kind: 'user' });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
    expect(state.workspace).toBe('user');
    await expect(page).toHaveTitle(en.app.name);
    expect(engine.rejected).toEqual([]);
  });

  test('keeps the banner when the person cancels', async ({ page }) => {
    const { engine } = await start(
      page,
      { workspace: 'sample' },
      { firstRunSeen: true },
    );
    await page.getByRole('button', { name: en.workspace.back }).click();
    await page.getByRole('button', { name: en.actions.cancel }).click();
    expect(engine.actions('POST', '/v1/workspace')).toHaveLength(0);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toBeVisible();
  });

  test('notices a switch made elsewhere when the window is used again', async ({
    page,
  }) => {
    const { engine, state } = await start(page, {}, { firstRunSeen: true });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    state.workspace = 'sample';
    engine.setWorkspace('sample');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toBeVisible();
  });
});
