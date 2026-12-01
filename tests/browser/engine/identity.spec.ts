// The SEC identity and the workspace against a real engine (GUI.5b1): what
// Settings and the first-run screen show and send is what the engine keeps. No
// provider is reached. Each test passes with and without an SEC identity set up
// outside the application, and leaves the engine as it found it. See README.md
// in this folder.
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

const h1 = (page: import('@playwright/test').Page) =>
  page.getByRole('heading', { level: 1 });

test.describe('the SEC identity against the engine', () => {
  test('Settings shows what the engine says, saves through it and removes the stored one', async ({
    page,
    engine,
  }) => {
    await openApp(page, engine);
    await page
      .getByRole('navigation', { name: en.nav.label })
      .getByRole('link', { name: en.nav.settings })
      .click();
    await expect(h1(page)).toHaveText(en.nav.settings);
    const before = (
      await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity')
    ).body;
    // The source line is the engine's own source, in the application's words.
    await expect(
      page.getByText(en.identity.source[before.source], { exact: false }),
    ).toBeVisible();

    try {
      await page
        .getByLabel(en.identity.label)
        .fill('  Test Person test.person@example.com  ');
      await page.getByRole('button', { name: en.identity.save }).click();
      const read = async () =>
        (await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity'))
          .body;
      await expect.poll(async () => (await read()).source).toBe('stored');
      const stored = await read();
      // The page shows the value the engine stored, which it trimmed.
      expect(stored.identity).toBe('Test Person test.person@example.com');
      await expect(
        page.getByText(
          en.identity.savedAs.replace('{identity}', stored.identity ?? ''),
        ),
      ).toBeVisible();
      // The identity is never in the information document.
      const info = (await engine.get<Schemas['InfoDocument']>('/v1/info')).body;
      expect(JSON.stringify(info)).not.toContain('test.person');
      expect(info.sec_identity_source).toBe('stored');
    } finally {
      await engine.delete('/v1/sec-identity');
    }
    const after = (
      await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity')
    ).body;
    expect(after.source).toBe(
      before.source === 'stored' ? 'none' : before.source,
    );
  });

  test('has the engine refuse a line break, and stops the field at the engine’s length limit', async ({
    page,
    engine,
  }) => {
    const refused = await engine.put<Schemas['FailureEnvelope']>(
      '/v1/sec-identity',
      { identity: 'a\nb' },
    );
    expect(refused.status).toBe(400);
    await openApp(page, engine);
    await page
      .getByRole('navigation', { name: en.nav.label })
      .getByRole('link', { name: en.nav.settings })
      .click();
    await page.getByLabel(en.identity.label).fill('a'.repeat(201));
    // The field stops at 200 characters, as the engine's rule does.
    await expect(page.getByLabel(en.identity.label)).toHaveValue(
      'a'.repeat(200),
    );
  });

  test('shows the first-run screen only when the engine has no identity in use', async ({
    page,
    engine,
  }) => {
    const before = (
      await engine.get<Schemas['SecIdentityDocument']>('/v1/sec-identity')
    ).body;
    await openApp(page, engine, { firstRun: true });
    if (before.configured) {
      await expect(h1(page)).not.toHaveText(en.firstRun.heading);
    } else {
      await expect(h1(page)).toHaveText(en.firstRun.heading);
      await page.getByRole('button', { name: en.firstRun.skip }).click();
      await expect(h1(page)).toHaveText(en.nav.gettingStarted);
    }
  });
});

test.describe('the workspace against the engine', () => {
  test('shows no sample banner in the user’s own workspace, as the engine says', async ({
    page,
    engine,
  }) => {
    const workspace = (
      await engine.get<Schemas['WorkspaceDocument']>('/v1/workspace')
    ).body;
    expect(workspace.active).toBe('user');
    await openApp(page, engine);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
  });
});
