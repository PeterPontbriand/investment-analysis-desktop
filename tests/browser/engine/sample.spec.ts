// The sample workspace against a real engine (GUI.5b2): the page builds the
// sample with the real data providers, opens it, shows the banner and the
// sample's watchlist as the engine serves them, and goes back. It needs the
// providers and an SEC identity set up outside the application, and is skipped
// without them. Nothing here names a company, a number or a provider. See
// README.md in this folder.
import type { Page } from '@playwright/test';
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const navLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name, exact: true });

test.describe('the sample workspace against the engine', () => {
  test.use({ allowedHttpStatuses: [409] });

  test('builds, opens, shows the sample as the engine serves it, and goes back', async ({
    page,
    engine,
  }) => {
    test.setTimeout(900_000);
    test.skip(
      !engine.providers,
      'The data providers could not be reached from this machine.',
    );
    const identity = (
      await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity')
    ).body;
    test.skip(
      !identity.configured,
      'The sample build needs an SEC identity set up outside the application.',
    );

    try {
      await openApp(page, engine);
      await navLink(page, en.nav.settings).click();
      await page.getByRole('button', { name: en.sample.build }).click();
      await expect(h1(page)).toHaveText(en.sample.heading);
      // The engine's own state ends the wait: ready, or why it failed.
      await expect
        .poll(
          async () =>
            (await engine.get<Schemas['SampleDocument']>('/v1/sample')).body
              .state,
          { timeout: 800_000, intervals: [5_000] },
        )
        .not.toBe('building');
      const sample = (await engine.get<Schemas['SampleDocument']>('/v1/sample'))
        .body;
      expect(sample.state).toBe('ready');
      await expect(page.getByText(en.sample.buildReady)).toBeVisible();

      await page.getByRole('button', { name: en.workspace.open }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: en.workspace.open })
        .click();
      await expect(h1(page)).toHaveText(en.nav.gettingStarted);
      await expect(
        page.getByRole('region', { name: en.workspace.sampleName }),
      ).toBeVisible();
      const workspace = (
        await engine.get<Schemas['WorkspaceDocument']>('/v1/workspace')
      ).body;
      expect(workspace.active).toBe('sample');

      // The Watchlists screen lists what the engine serves for the sample.
      const served = (
        await engine.get<Schemas['WatchlistListDocument']>('/v1/watchlists')
      ).body;
      expect(served.items.length).toBeGreaterThan(0);
      await navLink(page, en.nav.watchlists).click();
      for (const item of served.items)
        await expect(
          page.getByRole('link', { name: item.display_name, exact: true }),
        ).toBeVisible();

      await page
        .getByRole('region', { name: en.workspace.sampleName })
        .getByRole('button', { name: en.workspace.back })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: en.workspace.back })
        .click();
      await expect(h1(page)).toHaveText(en.nav.watchlists);
      expect(
        (await engine.get<Schemas['WorkspaceDocument']>('/v1/workspace')).body
          .active,
      ).toBe('user');
    } finally {
      // Leave the engine as found: the user's workspace, and no sample.
      await engine.post('/v1/workspace', { kind: 'user' });
      await engine.delete('/v1/sample');
    }
  });
});
