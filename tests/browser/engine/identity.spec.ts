// The SEC identity and the workspace against a real engine (GUI.5b1, GUI.5k):
// what Settings and the first-run screen show and send is what the engine keeps
// as the name and the email of its user. No provider is reached. Each test
// leaves the engine as it found it. See README.md in this folder.
import type { components } from '../../../src/api/schema.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };
import { expect, openApp, test } from './real-engine.ts';

type Schemas = components['schemas'];

const h1 = (page: import('@playwright/test').Page) =>
  page.getByRole('heading', { level: 1 });

test.describe('the SEC identity against the engine', () => {
  // The engine refuses a name with a line break, on purpose.
  test.use({ allowedHttpStatuses: [400] });

  test('Settings shows what the engine says and saves through it', async ({
    page,
    engine,
  }) => {
    const read = async () =>
      (await engine.get<Schemas['UserDocument']>('/v1/users/me')).body;
    const before = await read();
    await openApp(page, engine);
    await page
      .getByRole('navigation', { name: en.nav.label })
      .getByRole('link', { name: en.nav.settings })
      .click();
    await expect(h1(page)).toHaveText(en.nav.settings);
    await expect(page.getByLabel(en.identity.nameLabel)).toHaveValue(
      before.name ?? '',
    );
    await expect(page.getByLabel(en.identity.emailLabel)).toHaveValue(
      before.email ?? '',
    );

    try {
      await page.getByLabel(en.identity.nameLabel).fill('  Test Person  ');
      await page
        .getByLabel(en.identity.emailLabel)
        .fill('  test.person@example.com  ');
      await page.getByRole('button', { name: en.identity.save }).click();
      await expect.poll(async () => (await read()).name).toBe('Test Person');
      const stored = await read();
      // The page shows the values the engine stored, which it trimmed.
      expect(stored.email).toBe('test.person@example.com');
      expect(stored.sec_identity_configured).toBe(true);
      await expect(
        page.getByText(
          en.identity.savedAs
            .replace('{name}', stored.name ?? '')
            .replace('{email}', stored.email ?? ''),
        ),
      ).toBeVisible();
      // The identity is never in the information document.
      const info = (await engine.get<Schemas['InfoDocument']>('/v1/info')).body;
      expect(JSON.stringify(info)).not.toContain('test.person');
      expect(info.sec_identity_configured).toBe(true);
    } finally {
      if (before.name !== null && before.email !== null)
        await engine.put('/v1/users/me', {
          name: before.name,
          email: before.email,
        });
    }
  });

  test('has the engine refuse a line break, and stops each field at the engine’s length limit', async ({
    page,
    engine,
  }) => {
    const refused = await engine.put<Schemas['FailureEnvelope']>(
      '/v1/users/me',
      { name: 'a\nb', email: 'a@example.com' },
    );
    expect(refused.status).toBe(400);
    expect(refused.body.reason_code).toBe('invalid_parameter');
    await openApp(page, engine);
    await page
      .getByRole('navigation', { name: en.nav.label })
      .getByRole('link', { name: en.nav.settings })
      .click();
    await page.getByLabel(en.identity.nameLabel).fill('a'.repeat(101));
    // The fields stop at 100 characters, as the engine's rule does.
    await expect(page.getByLabel(en.identity.nameLabel)).toHaveValue(
      'a'.repeat(100),
    );
    await page.getByLabel(en.identity.emailLabel).fill('b'.repeat(101));
    await expect(page.getByLabel(en.identity.emailLabel)).toHaveValue(
      'b'.repeat(100),
    );
  });

  test('shows the first-run screen only when the engine has no identity in use', async ({
    page,
    engine,
  }) => {
    const before = (await engine.get<Schemas['UserDocument']>('/v1/users/me'))
      .body;
    await openApp(page, engine, { firstRun: true });
    if (before.sec_identity_configured) {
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
    const workspaces = (
      await engine.get<Schemas['WorkspacesDocument']>('/v1/workspaces')
    ).body;
    expect(workspaces.items[0]).toMatchObject({
      name: 'default',
      kind: 'user',
    });
    await openApp(page, engine);
    await expect(
      page.getByRole('region', { name: en.workspace.sampleName }),
    ).toHaveCount(0);
  });
});
