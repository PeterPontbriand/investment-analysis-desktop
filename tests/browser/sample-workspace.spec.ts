// The prebuilt sample workspace (GUI.5b5): opening and leaving it, the controls
// in Settings, Getting started's offer and the Try it guide, against the engine
// mock that keeps the active workspace between requests.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine, showWatchlists } from './engine-mock.ts';
import {
  engineWorld,
  newWorld,
  workspaceKey,
  type World,
} from './engine-world.ts';
import { selectionHandler } from '../fixtures/api/selection.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name });
const banner = (page: Page) =>
  page.getByRole('region', { name: en.workspace.sampleName });

// `inSample` starts the application in a sample workspace the person opened
// before, as the application remembers it across a restart (D514).
async function start(
  page: Page,
  world: Partial<World> & { inSample?: boolean } = {},
  options: { firstRun?: boolean } = {},
) {
  const { inSample, ...engineState } = world;
  if (options.firstRun === true)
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
    identity: { name: 'Ada', email: 'ada@example.com' },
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
  if (options.firstRun !== true) await showWatchlists(page);
  return { engine, state };
}

async function settings(page: Page) {
  await navLink(page, en.nav.settings).click();
  await expect(h1(page)).toHaveText(en.nav.settings);
}

test.describe('the first-run screen', () => {
  test('has no sample choice, and Continue goes to Getting started', async ({
    page,
  }) => {
    const { engine } = await start(
      page,
      { identity: null },
      { firstRun: true },
    );
    await page.getByLabel(en.identity.nameLabel).fill('Ada');
    await page.getByLabel(en.identity.emailLabel).fill('ada@example.com');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(h1(page)).toBeVisible();
    await page.getByRole('button', { name: en.firstRun.continue }).click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    expect(engine.actions('POST', '/v1/workspaces')).toHaveLength(0);
  });
});

test.describe('opening and leaving', () => {
  test('opens a fresh copy after asking, lands on Getting started with the banner and the guide', async ({
    page,
  }) => {
    const { engine, state } = await start(page, { identity: null });
    await settings(page);
    await expect(page.getByText(/prepared on/)).toBeVisible();
    await page.getByRole('button', { name: en.workspace.open }).click();
    const dialog = page.getByRole('dialog', { name: en.workspace.openTitle });
    await expect(dialog).toContainText(en.workspace.openBody);
    await dialog.getByRole('button', { name: en.workspace.open }).click();
    const posts = await engine.recordedActions('POST', '/v1/workspaces');
    expect(posts[0]?.body).toEqual({ name: 'sample', kind: 'sample' });
    expect(state.samples).toEqual(['sample']);
    // Later requests name the workspace, so they never touch the user's own.
    await expect
      .poll(
        () =>
          engine.requests
            .filter((request) => request.url.pathname === '/v1/info')
            .at(-1)?.headers['ian-workspace'],
      )
      .toBe('sample');
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    await expect(banner(page)).toBeVisible();
    await expect(navLink(page, en.nav.tryIt)).toBeVisible();
    const inside = page.getByRole('region', {
      name: en.gettingStarted.sample.heading,
    });
    await expect(
      inside.getByRole('link', { name: en.nav.tryIt }),
    ).toBeVisible();
    expect(engine.rejected).toEqual([]);
  });

  test('opening while the sample is open starts it again, after asking', async ({
    page,
  }) => {
    const { engine, state } = await start(page, { inSample: true });
    await settings(page);
    await page.getByRole('button', { name: en.workspace.open }).click();
    await expect(
      page.getByRole('dialog', { name: en.workspace.resetTitle }),
    ).toContainText(en.workspace.resetBody);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.workspace.open })
      .click();
    // The copy that existed is discarded, and a fresh one made under the same name.
    await engine.recordedActions('DELETE', '/v1/workspaces/sample');
    await engine.recordedActions('POST', '/v1/workspaces');
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    expect(state.samples).toEqual(['sample']);
  });

  test('goes back to the own workspace from Settings', async ({ page }) => {
    const { state } = await start(page, { inSample: true });
    await settings(page);
    await page
      .locator('section[aria-labelledby="sample-heading"]')
      .getByRole('button', { name: en.workspace.back })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.workspace.back })
      .click();
    await expect(h1(page)).toHaveText(en.nav.overview);
    expect(state.samples).toEqual([]);
  });

  test('says an engine without a sample has none, and cannot open it', async ({
    page,
  }) => {
    const { engine } = await start(page, { sampleAvailable: false });
    await settings(page);
    await expect(page.getByText(en.sample.unavailable)).toBeVisible();
    await page
      .getByRole('button', { name: en.workspace.open })
      .click({ force: true });
    expect(engine.actions('POST', '/v1/workspaces')).toHaveLength(0);
  });
});

test.describe('Getting started and Try it', () => {
  test('offers the sample directly, with no build, and no identity needed', async ({
    page,
  }) => {
    await start(page, { identity: null });
    await navLink(page, en.nav.gettingStarted).click();
    const offer = page.getByRole('region', {
      name: en.gettingStarted.sample.heading,
    });
    await expect(offer).toContainText(en.gettingStarted.sample.offer);
    await expect(
      offer.getByRole('button', { name: en.workspace.open }),
    ).toBeVisible();
  });

  test('says the engine has no sample, instead of offering it', async ({
    page,
  }) => {
    await start(page, { sampleAvailable: false });
    await navLink(page, en.nav.gettingStarted).click();
    await expect(page.getByText(en.sample.unavailable)).toBeVisible();
  });

  test('shows the guide’s six steps and the snapshot date while the sample is open', async ({
    page,
  }) => {
    await start(page, { inSample: true });
    await navLink(page, en.nav.tryIt).click();
    await expect(h1(page)).toHaveText(en.tryIt.heading);
    await expect(page.getByText(/prepared on/)).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveCount(
      // The sidebar's items are in a list too.
      (await page.getByRole('navigation').getByRole('listitem').count()) + 6,
    );
    await page
      .getByRole('main')
      .getByRole('link', { name: en.nav.runs })
      .click();
    await expect(h1(page)).toHaveText(en.nav.runs);
  });

  test('warns on Try it that the refresh steps need an SEC identity, when none is set', async ({
    page,
  }) => {
    await start(page, { inSample: true, identity: null });
    await navLink(page, en.nav.tryIt).click();
    await expect(page.getByText(en.refresh.secIdentity)).toBeVisible();
  });

  test('says the sample is not open, when it is not', async ({ page }) => {
    await start(page);
    await page.goto(`${engineUrl}`);
    await showWatchlists(page);
    await expect(navLink(page, en.nav.tryIt)).toHaveCount(0);
  });
});
