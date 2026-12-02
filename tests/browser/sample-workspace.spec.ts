// The sample workspace (GUI.5b2): the first-run choice, building with progress,
// opening, the controls in Settings, Getting started's offer and the Try it
// guide, against the engine mock that keeps the sample between requests.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine } from './engine-mock.ts';
import { engineWorld, newWorld, type World } from './engine-world.ts';
import { selectionHandler } from '../fixtures/api/selection.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name });
const banner = (page: Page) =>
  page.getByRole('region', { name: en.workspace.sampleName });

async function start(
  page: Page,
  world: Partial<World> = {},
  options: { firstRun?: boolean } = {},
) {
  if (options.firstRun === true)
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
  const state = newWorld({ identity: 'Ada ada@example.com', ...world });
  const served = engineWorld(state);
  const forms = selectionHandler();
  const engine = await mockEngine(
    page,
    (url, request) => served(url, request) ?? forms(url),
  );
  await page.goto(engineUrl);
  return { engine, state };
}

async function settings(page: Page) {
  await navLink(page, en.nav.settings).click();
  await expect(h1(page)).toHaveText(en.nav.settings);
}

test.describe('building the sample', () => {
  test('from Settings: shows progress, then the way to open it', async ({
    page,
  }) => {
    const { engine } = await start(page);
    await settings(page);
    await expect(page.getByText(en.sample.state.absent)).toBeVisible();
    await page.getByRole('button', { name: en.sample.build }).click();
    await engine.recordedActions('POST', '/v1/sample');
    await expect(h1(page)).toHaveText(en.sample.heading);
    await expect(page.getByText(en.sample.buildIntro)).toBeVisible();
    await expect(page.getByRole('progressbar')).toBeVisible();
    await expect(page.getByText(en.sample.buildReady)).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByRole('button', { name: en.workspace.open }),
    ).toBeVisible();
    expect(engine.rejected).toEqual([]);
  });

  test('says what failed, and Rebuild starts again', async ({ page }) => {
    const { engine, state } = await start(page, {
      buildEndsIn: 'failed',
      buildFailure: 'The build could not read its data.',
    });
    await settings(page);
    await page.getByRole('button', { name: en.sample.build }).click();
    await expect(page.getByText(en.sample.buildFailed)).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByText('The build could not read its data.'),
    ).toBeVisible();
    state.buildEndsIn = 'ready';
    await page.getByRole('button', { name: en.sample.rebuild }).click();
    await engine.recordedActions('POST', '/v1/sample', 2);
    await expect(page.getByText(en.sample.buildReady)).toBeVisible({
      timeout: 15_000,
    });
  });

  test('needs an SEC identity first, and says so', async ({ page }) => {
    const { engine } = await start(page, { identity: null });
    await settings(page);
    await expect(page.getByText(en.sample.needsIdentity)).toBeVisible();
    const build = page.getByRole('button', { name: en.sample.build });
    await expect(build).toHaveAttribute('aria-disabled', 'true');
    await build.click({ force: true });
    expect(engine.actions('POST', '/v1/sample')).toHaveLength(0);
  });

  test('is offered on the first-run screen once an identity is saved, checked, and starts the build', async ({
    page,
  }) => {
    const { engine } = await start(
      page,
      { identity: null },
      { firstRun: true },
    );
    await expect(page.getByLabel(en.firstRun.sampleChoice)).toHaveCount(0);
    await page.getByLabel(en.identity.label).fill('Ada ada@example.com');
    await page.getByRole('button', { name: en.identity.save }).click();
    await expect(page.getByLabel(en.firstRun.sampleChoice)).toBeChecked();
    await page.getByRole('button', { name: en.firstRun.continue }).click();
    await engine.recordedActions('POST', '/v1/sample');
    await expect(h1(page)).toHaveText(en.sample.heading);
  });

  test('is not offered when the first-run screen is skipped', async ({
    page,
  }) => {
    await start(page, { identity: null }, { firstRun: true });
    await expect(page.getByLabel(en.firstRun.sampleChoice)).toHaveCount(0);
    await page.getByRole('button', { name: en.firstRun.skip }).click();
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
  });
});

test.describe('opening, leaving and removing', () => {
  test('opens a fresh copy after asking, lands on Getting started with the banner and the guide', async ({
    page,
  }) => {
    const { engine, state } = await start(page, { sample: 'ready' });
    await settings(page);
    await page.getByRole('button', { name: en.workspace.open }).click();
    const dialog = page.getByRole('dialog', { name: en.workspace.openTitle });
    await expect(dialog).toContainText(en.workspace.openBody);
    await dialog.getByRole('button', { name: en.workspace.open }).click();
    const posts = await engine.recordedActions('POST', '/v1/workspace');
    expect(posts[0]?.body).toEqual({ kind: 'sample' });
    expect(state.workspace).toBe('sample');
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
    const { engine } = await start(page, {
      sample: 'ready',
      workspace: 'sample',
    });
    await settings(page);
    await page.getByRole('button', { name: en.workspace.open }).click();
    await expect(
      page.getByRole('dialog', { name: en.workspace.resetTitle }),
    ).toContainText(en.workspace.resetBody);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.workspace.open })
      .click();
    await engine.recordedActions('POST', '/v1/workspace');
    await expect(h1(page)).toHaveText(en.nav.gettingStarted);
  });

  test('goes back to the own workspace from Settings, and the sample can then be removed', async ({
    page,
  }) => {
    const { engine, state } = await start(page, {
      sample: 'ready',
      workspace: 'sample',
    });
    await settings(page);
    const remove = page.getByRole('button', { name: en.sample.remove });
    // Removing is refused while the sample is open.
    await expect(remove).toHaveAttribute('aria-disabled', 'true');
    await page
      .locator('section[aria-labelledby="sample-heading"]')
      .getByRole('button', { name: en.workspace.back })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: en.workspace.back })
      .click();
    await expect(h1(page)).toHaveText(en.nav.watchlists);
    expect(state.workspace).toBe('user');
    await settings(page);
    await remove.click();
    await page
      .getByRole('dialog', { name: en.sample.removeTitle })
      .getByRole('button', { name: en.sample.remove })
      .click();
    await engine.recordedActions('DELETE', '/v1/sample');
    await expect(page.getByText(en.sample.state.absent)).toBeVisible();
    expect(state.sample).toBe('absent');
  });

  test('an outdated sample can still be opened or rebuilt', async ({
    page,
  }) => {
    await start(page, { sample: 'outdated' });
    await settings(page);
    await expect(page.getByText(en.sample.state.outdated)).toBeVisible();
    await expect(
      page.getByRole('button', { name: en.workspace.open }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: en.sample.rebuild }),
    ).toBeVisible();
  });

  test('shows a build the engine already runs, with a way to its progress, and no way to open yet', async ({
    page,
  }) => {
    await start(page, { sample: 'building', buildTotal: 1000 });
    await settings(page);
    await expect(page.getByText(en.sample.state.building)).toBeVisible();
    await expect(
      page.getByRole('button', { name: en.workspace.open }),
    ).toHaveCount(0);
    await page.getByRole('link', { name: en.sample.seeProgress }).click();
    await expect(page.getByText(en.sample.buildIntro)).toBeVisible();
  });
});

test.describe('Getting started and Try it', () => {
  test('offers to build the sample, or says an identity is needed first', async ({
    page,
  }) => {
    await start(page, { identity: null });
    await navLink(page, en.nav.gettingStarted).click();
    const offer = page.getByRole('region', {
      name: en.gettingStarted.sample.heading,
    });
    await expect(offer).toContainText(
      en.gettingStarted.sample.needsIdentity.replace(
        '{settings}',
        en.nav.settings,
      ),
    );
  });

  test('links the build when an identity is set and no sample exists', async ({
    page,
  }) => {
    await start(page);
    await navLink(page, en.nav.gettingStarted).click();
    await page
      .getByRole('link', { name: en.gettingStarted.sample.build })
      .click();
    await expect(h1(page)).toHaveText(en.sample.heading);
  });

  test('shows the guide’s six steps while the sample is open, each with its screen', async ({
    page,
  }) => {
    await start(page, { sample: 'ready', workspace: 'sample' });
    await navLink(page, en.nav.tryIt).click();
    await expect(h1(page)).toHaveText(en.tryIt.heading);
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

  test('says the sample is not open, when it is not', async ({ page }) => {
    await start(page);
    await page.goto(`${engineUrl}`);
    await expect(navLink(page, en.nav.tryIt)).toHaveCount(0);
  });
});
