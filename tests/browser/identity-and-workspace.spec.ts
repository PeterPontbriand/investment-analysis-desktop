// The first-run screen, the SEC identity in Settings and the sample workspace's
// banner (GUI.5b1), against the engine mock. The engine keeps the user's name
// and email and the sample workspaces; the application remembers which
// workspace it works in. The mock stands in for the engine.
import type { Page, Request } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, showWatchlists } from './engine-mock.ts';
import {
  engineWorld,
  newWorld,
  workspaceKey,
  type World,
} from './engine-world.ts';
import { info } from '../fixtures/api/data.ts';
import { allStrategies, selectionHandler } from '../fixtures/api/selection.ts';
import { ok } from '../fixtures/api/server.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name });

async function fillIdentity(page: Page, name: string, email: string) {
  await page.getByLabel(en.identity.nameLabel).fill(name);
  await page.getByLabel(en.identity.emailLabel).fill(email);
}

// `inSample` starts the application in a sample workspace the person opened
// before, as the application remembers it across a restart (D514).
async function start(
  page: Page,
  world: Partial<World> & { inSample?: boolean } = {},
  options: { firstRunSeen?: boolean } = {},
) {
  const { inSample, ...engineState } = world;
  if (options.firstRunSeen !== true)
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
  if (inSample === true)
    await page.addInitScript(
      ([key, name]) => {
        if (sessionStorage.getItem('seeded') === null) {
          localStorage.setItem(key!, name!);
          sessionStorage.setItem('seeded', 'yes');
        }
      },
      [workspaceKey, 'sample'],
    );
  const state = newWorld({
    ...(inSample === true ? { samples: ['sample'] } : {}),
    ...engineState,
  });
  const served = engineWorld(state);
  const forms = selectionHandler();
  const engine = await mockEngine(
    page,
    (url, request) => served(url, request) ?? forms(url),
  );
  await page.goto(engineUrl);
  // The first-run screen stands in front of the screens until it is left.
  if (options.firstRunSeen === true || state.identity !== null)
    await showWatchlists(page);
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
    await fillIdentity(page, '  Ada Lovelace ', ' ada@example.com ');
    await page.getByRole('button', { name: en.identity.save }).click();
    // The line shows the engine's stored values, which it trimmed.
    await expect(
      page.getByText(
        en.identity.savedAs
          .replace('{name}', 'Ada Lovelace')
          .replace('{email}', 'ada@example.com'),
        { exact: true },
      ),
    ).toBeVisible();
    const puts = await engine.recordedActions('PUT', '/v1/users/me');
    expect(puts[0]?.body).toEqual({
      name: '  Ada Lovelace ',
      email: ' ada@example.com ',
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
    await fillIdentity(page, 'Ada', 'ada@example.org');
    await page.getByRole('button', { name: en.identity.save }).click();
    await page.getByRole('button', { name: en.identity.edit }).click();
    await expect(page.getByLabel(en.identity.nameLabel)).toHaveValue('Ada');
    await expect(page.getByLabel(en.identity.emailLabel)).toHaveValue(
      'ada@example.org',
    );
  });

  test('refuses a blank name or email without asking the engine, and shows the engine’s refusal of another', async ({
    page,
  }) => {
    const { engine } = await start(page);
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(page.getByText(en.identity.required)).toBeVisible();
    await page.getByLabel(en.identity.nameLabel).fill('Ada');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(page.getByText(en.identity.required)).toBeVisible();
    expect(engine.actions('PUT', '/v1/users/me')).toHaveLength(0);
    await fillIdentity(page, 'bad', 'ada@example.com');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(
      page.getByText('The name must not have line breaks.'),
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
    expect(engine.actions('PUT', '/v1/users/me')).toHaveLength(0);
    await navLink(page, en.nav.analyze).click();
    await expect(page.getByText(en.refresh.secIdentity)).toBeVisible();
    await expect
      .poll(() => selectionRequests)
      .toEqual({
        started: allStrategies.items.length,
        finished: allStrategies.items.length,
      });
    await page.reload();
    await expect(h1(page)).toHaveText(en.nav.overview);
  });

  test('is not shown when the user has a name and an email', async ({
    page,
  }) => {
    await start(page, { identity: { name: 'Ada', email: 'ada@example.com' } });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
  });

  test('is not shown by an engine that cannot keep an identity', async ({
    page,
  }) => {
    await mockEngine(page, (url) =>
      url.pathname === '/v1/info' ? ok({ ...info, features: [] }) : undefined,
    );
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
    await page.goto(engineUrl);
    await showWatchlists(page);
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    await navLink(page, en.nav.settings).click();
    await expect(page.getByText(en.identity.unsupported)).toBeVisible();
  });
});

test.describe('Settings', () => {
  test('shows the stored name and email, and replaces them', async ({
    page,
  }) => {
    const { engine, state } = await start(
      page,
      { identity: { name: 'Ada', email: 'ada@example.com' } },
      { firstRunSeen: true },
    );
    await navLink(page, en.nav.settings).click();
    await expect(h1(page)).toHaveText(en.nav.settings);
    await expect(page.getByLabel(en.identity.nameLabel)).toHaveValue('Ada');
    await expect(page.getByLabel(en.identity.emailLabel)).toHaveValue(
      'ada@example.com',
    );
    await fillIdentity(page, 'Grace', 'grace@example.com');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(
      page.getByText(
        en.identity.savedAs
          .replace('{name}', 'Grace')
          .replace('{email}', 'grace@example.com'),
      ),
    ).toBeVisible();
    expect(state.identity).toEqual({
      name: 'Grace',
      email: 'grace@example.com',
    });
    // The engine has no operation that clears them, so the screen offers none.
    await expect(page.getByRole('button', { name: /^Remove$/ })).toHaveCount(0);
    expect(engine.rejected).toEqual([]);
  });

  test('shows empty fields when the user has no name and no email', async ({
    page,
  }) => {
    await start(page, {}, { firstRunSeen: true });
    await navLink(page, en.nav.settings).click();
    await expect(page.getByLabel(en.identity.nameLabel)).toHaveValue('');
    await expect(page.getByLabel(en.identity.emailLabel)).toHaveValue('');
  });

  test('clears the missing-identity notice once one is saved, with no restart', async ({
    page,
  }) => {
    await start(page, {}, { firstRunSeen: true });
    await navLink(page, en.nav.analyze).click();
    await expect(page.getByText(en.refresh.secIdentity)).toBeVisible();
    await page.getByRole('link', { name: en.refresh.openSettings }).click();
    await fillIdentity(page, 'Ada', 'ada@example.com');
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
    await start(page, { inSample: true }, { firstRunSeen: true });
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

  test('names the sample workspace in every request, and the own workspace in none', async ({
    page,
  }) => {
    const { engine } = await start(
      page,
      { inSample: true },
      { firstRunSeen: true },
    );
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toBeVisible();
    await navLink(page, en.nav.runs).click();
    await expect(h1(page)).toHaveText(en.nav.runs);
    await expect
      .poll(
        () =>
          engine.requests.filter((request) =>
            request.url.pathname.startsWith('/v1/runs'),
          ).length,
      )
      .toBeGreaterThan(0);
    for (const request of engine.requests)
      expect(request.headers['ian-workspace']).toBe('sample');
  });

  test('is absent in the user’s own workspace', async ({ page }) => {
    const { engine } = await start(page, {}, { firstRunSeen: true });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
    for (const request of engine.requests)
      expect(request.headers).not.toHaveProperty('ian-workspace');
  });

  test('goes back to the user’s workspace after asking, and lands on the Overview (D569)', async ({
    page,
  }) => {
    const { engine, state } = await start(
      page,
      { inSample: true },
      { firstRunSeen: true },
    );
    await navLink(page, en.nav.about).click();
    await page.getByRole('button', { name: en.workspace.back }).click();
    const dialog = page.getByRole('dialog', { name: en.workspace.backTitle });
    await expect(dialog).toContainText(en.workspace.backBody);
    await dialog.getByRole('button', { name: en.workspace.back }).click();
    await engine.recordedActions('DELETE', '/v1/workspaces/sample');
    await expect(h1(page)).toHaveText(en.nav.overview);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
    expect(state.samples).toEqual([]);
    await expect(page).toHaveTitle(en.app.name);
    // A restart opens the own workspace.
    expect(
      await page.evaluate((key) => localStorage.getItem(key), workspaceKey),
    ).toBeNull();
    expect(engine.rejected).toEqual([]);
  });

  test('keeps the banner when the person cancels', async ({ page }) => {
    const { engine } = await start(
      page,
      { inSample: true },
      { firstRunSeen: true },
    );
    await page.getByRole('button', { name: en.workspace.back }).click();
    await page.getByRole('button', { name: en.actions.cancel }).click();
    expect(engine.actions('DELETE', '/v1/workspaces/sample')).toHaveLength(0);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toBeVisible();
  });

  test('goes back to the own workspace when the engine no longer has the sample', async ({
    page,
  }) => {
    await start(page, { inSample: true, samples: [] }, { firstRunSeen: true });
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
    await expect(page).toHaveTitle(en.app.name);
  });
});
