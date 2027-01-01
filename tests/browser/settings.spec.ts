// Settings: the appearance, the SEC identity and the way to the Suite Manager.
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine } from './engine-mock.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

test('Settings holds the theme choice, the SEC identity and the Suite Manager', async ({
  page,
}) => {
  await mockEngine(page, () => undefined);
  await page.goto(engineUrl);
  const settings = () =>
    page
      .getByRole('navigation')
      .getByRole('link', { name: en.nav.settings })
      .click();
  await settings();
  const panels = page.getByRole('heading', { level: 2 });
  await expect(panels.first()).toHaveText(en.appearance.heading);
  await expect(page.getByText(en.identity.engineSetting)).toBeVisible();
  await expect(
    page.getByRole('button', { name: en.suiteManager.open }),
  ).toBeVisible();
  const root = page.locator('html');
  await expect(root).not.toHaveAttribute('data-theme', /.*/);
  await page.getByRole('radio', { name: en.appearance.dark }).check();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(28, 28, 26)',
  );
  // The choice stays after a reload.
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await settings();
  await page.getByRole('radio', { name: en.appearance.system }).check();
  await expect(root).not.toHaveAttribute('data-theme', /.*/);
});
