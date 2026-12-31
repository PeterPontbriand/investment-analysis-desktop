// The setup screen (D550): shown when the installed engine cannot be used. The
// browser stands in for the shell with a script that holds the engine's
// connection while its state is failed.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine } from './engine-mock.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

type Scripted =
  | { state: 'idle' }
  | {
      state: 'failed';
      failure: 'not_installed' | 'too_old' | 'would_not_start';
      installedVersion: string | null;
    };

declare global {
  interface Window {
    __setup: Scripted & { pinVersion: string };
    __calls: string[];
    __installerStarts: boolean;
    __fixOnRetry: boolean;
  }
}

async function start(page: Page, initial: Scripted, installerStarts = false) {
  await page.addInitScript(
    ([first, starts]) => {
      window.__setup = { ...first, pinVersion: '0.2.0a14' };
      window.__calls = [];
      window.__installerStarts = starts;
      window.__fixOnRetry = true;
      (window as unknown as { engineSetupScript: unknown }).engineSetupScript =
        {
          read: () => window.__setup,
          // The shell looks for the engine again; here it is found.
          retry: () => {
            window.__calls.push('retry');
            if (window.__fixOnRetry)
              window.__setup = { state: 'idle', pinVersion: '0.2.0a14' };
          },
          openInstaller: () => {
            window.__calls.push('openInstaller');
            return window.__installerStarts;
          },
        };
    },
    [initial, installerStarts] as const,
  );
  await mockEngine(page);
  await page.goto(engineUrl);
}

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

const cases = [
  {
    failure: 'not_installed',
    installedVersion: null,
    heading: en.engineSetup.heading.notInstalled,
    text: en.engineSetup.message.notInstalled,
  },
  {
    failure: 'too_old',
    installedVersion: '0.2.0a13',
    heading: en.engineSetup.heading.tooOld,
    text: en.engineSetup.message.tooOld
      .replace('{minimum}', '0.2.0a14')
      .replace('{installed}', '0.2.0a13'),
  },
  {
    failure: 'would_not_start',
    installedVersion: null,
    heading: en.engineSetup.heading.wouldNotStart,
    text: en.engineSetup.message.wouldNotStart,
  },
] as const;

for (const item of cases) {
  test.describe(`when the engine cannot be used: ${item.failure}`, () => {
    test('shows its heading and message with Open Suite Manager and Check again', async ({
      page,
    }) => {
      await start(page, {
        state: 'failed',
        failure: item.failure,
        installedVersion: item.installedVersion,
      });

      await expect(h1(page)).toHaveText(item.heading);
      await expect(h1(page)).toBeFocused();
      await expect(page.locator('p.message')).toHaveText(item.text);
      await expect(
        page.getByRole('button', { name: en.engineSetup.openInstaller }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: en.engineSetup.checkAgain }),
      ).toBeVisible();
      await expect(page.locator('body')).not.toContainText(/\buv\b|\bian\b/i);
    });
  });
}

test('Check again goes to the start screen once the engine is found', async ({
  page,
}) => {
  await start(page, {
    state: 'failed',
    failure: 'not_installed',
    installedVersion: null,
  });
  await expect(h1(page)).toHaveText(en.engineSetup.heading.notInstalled);

  await page.getByRole('button', { name: en.engineSetup.checkAgain }).click();

  await expect(
    page.getByRole('heading', { name: en.engineSetup.heading.notInstalled }),
  ).toHaveCount(0);
  await expect(h1(page)).toBeVisible();
  expect(await page.evaluate(() => window.__calls)).toEqual(['retry']);
});

test('the screen checks again by itself', async ({ page }) => {
  await page.clock.install();
  await start(page, {
    state: 'failed',
    failure: 'too_old',
    installedVersion: '0.2.0a13',
  });
  await expect(h1(page)).toHaveText(en.engineSetup.heading.tooOld);

  await page.clock.runFor(5000);

  await expect(
    page.getByRole('heading', { name: en.engineSetup.heading.tooOld }),
  ).toHaveCount(0);
  expect(await page.evaluate(() => window.__calls)).toEqual(['retry']);
});

test('Open Suite Manager opens the download page when the installer cannot be found', async ({
  page,
}) => {
  await start(page, {
    state: 'failed',
    failure: 'not_installed',
    installedVersion: null,
  });

  await page
    .getByRole('button', { name: en.engineSetup.openInstaller })
    .click();

  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { openedExternalUrls: string[] })
            .openedExternalUrls,
      ),
    )
    .toEqual(['https://peterpontbriand.github.io/investment-analysis-suite/']);
  expect(await page.evaluate(() => window.__calls)).toEqual(['openInstaller']);
});

test('Open Suite Manager opens no page when the installer starts', async ({
  page,
}) => {
  await start(
    page,
    { state: 'failed', failure: 'not_installed', installedVersion: null },
    true,
  );

  await page
    .getByRole('button', { name: en.engineSetup.openInstaller })
    .click();

  await expect
    .poll(() => page.evaluate(() => window.__calls))
    .toEqual(['openInstaller']);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { openedExternalUrls: string[] })
          .openedExternalUrls,
    ),
  ).toEqual([]);
  await expect(h1(page)).toHaveText(en.engineSetup.heading.notInstalled);
});
