// The prebuilt sample workspace against a real engine (GUI.5b5): the page opens
// the sample the engine ships, shows the banner and the sample's watchlists as
// the engine serves them, and goes back. It needs no providers and no SEC
// identity. Nothing here names a company, a number or a provider. See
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

  test('opens, shows the sample as the engine serves it, and goes back', async ({
    page,
    engine,
  }) => {
    const before = (
      await engine.get<Schemas['WorkspacesDocument']>('/v1/workspaces')
    ).body;
    test.skip(!before.sample.available, 'This engine does not ship a sample.');

    try {
      await openApp(page, engine);
      await navLink(page, en.nav.settings).click();
      await page.getByRole('button', { name: en.workspace.open }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: en.workspace.open })
        .click();
      await expect(h1(page)).toHaveText(en.nav.gettingStarted);
      await expect(
        page.getByRole('region', { name: en.workspace.sampleName }),
      ).toBeVisible();
      const workspaces = (
        await engine.get<Schemas['WorkspacesDocument']>('/v1/workspaces')
      ).body;
      expect(workspaces.items.map((item) => item.kind)).toEqual([
        'user',
        'sample',
      ]);
      const sample = workspaces.items.find((item) => item.kind === 'sample');

      // The Watchlists screen lists what the engine serves for the sample.
      const served = (
        await engine.get<Schemas['WatchlistListDocument']>(
          '/v1/watchlists',
          sample?.name,
        )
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
      // Going back lands on the Overview (D569), once the copy is discarded.
      await expect(h1(page)).toHaveText(en.nav.overview);
      // The copy is discarded, and the engine is as it was found.
      expect(
        (
          await engine.get<Schemas['WorkspacesDocument']>('/v1/workspaces')
        ).body.items.map((item) => item.kind),
      ).toEqual(['user']);
    } finally {
      const left = (
        await engine.get<Schemas['WorkspacesDocument']>('/v1/workspaces')
      ).body;
      for (const item of left.items)
        if (item.kind === 'sample')
          await engine.delete(`/v1/workspaces/${item.name}`);
    }
  });
});
