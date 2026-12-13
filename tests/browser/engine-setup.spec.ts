// The setup screen (GUI.5a2): shown while the managed engine installs, and for
// each failure, and while an update waits for a refresh. The browser stands in for the shell with a script that holds
// the engine's connection while its state is installing or failed.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { engineUrl, mockEngine } from './engine-mock.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

type Scripted =
  | { state: 'idle' }
  | { state: 'installing'; step: string }
  | { state: 'waiting' }
  | { state: 'failed'; failure: string; repair: boolean };

declare global {
  interface Window {
    __setup: Scripted & { pinVersion: string };
    __calls: string[];
  }
}

async function start(page: Page, initial: Scripted) {
  await page.addInitScript((first) => {
    window.__setup = { ...first, pinVersion: '0.1.0' };
    window.__calls = [];
    (window as unknown as { engineSetupScript: unknown }).engineSetupScript = {
      read: () => window.__setup,
      // The shell starts the launch again; a good launch ends the setup.
      retry: () => {
        window.__calls.push('retry');
        window.__setup = { state: 'idle', pinVersion: '0.1.0' };
      },
      repair: () => {
        window.__calls.push('repair');
        window.__setup = { state: 'idle', pinVersion: '0.1.0' };
      },
      // Update now stops the refresh; the update then ends the setup.
      updateNow: () => {
        window.__calls.push('updateNow');
        window.__setup = { state: 'idle', pinVersion: '0.1.0' };
      },
    };
  }, initial);
  await mockEngine(page);
  await page.goto(engineUrl);
}

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

test.describe('while the engine installs', () => {
  test('says the first start needs the internet and marks the current step', async ({
    page,
  }) => {
    await start(page, { state: 'installing', step: 'engine' });

    await expect(h1(page)).toHaveText(en.engineSetup.heading);
    await expect(h1(page)).toBeFocused();
    await expect(page.getByText(en.engineSetup.internetNotice)).toBeVisible();
    const steps = page.getByRole('list', { name: en.engineSetup.stepsLabel });
    await expect(steps.getByRole('listitem')).toHaveText([
      `${en.engineSetup.steps.connection}: ${en.engineSetup.status.done}`,
      `${en.engineSetup.steps.python}: ${en.engineSetup.status.done}`,
      `${en.engineSetup.steps.engine}: ${en.engineSetup.status.current}`,
      `${en.engineSetup.steps.verify}: ${en.engineSetup.status.waiting}`,
    ]);
    await expect(steps.locator('[aria-current="step"]')).toHaveCount(1);
    await expect(page.getByRole('status')).toContainText(
      en.engineSetup.steps.engine,
    );
  });

  test('moves to the start screen once the engine is ready', async ({
    page,
  }) => {
    await start(page, { state: 'installing', step: 'verify' });
    await expect(h1(page)).toHaveText(en.engineSetup.heading);

    await page.evaluate(() => {
      window.__setup = { state: 'idle', pinVersion: '0.1.0' };
    });

    await expect(h1(page)).not.toHaveText(en.engineSetup.heading);
    await expect(
      page.getByRole('heading', { name: en.engineSetup.heading }),
    ).toHaveCount(0);
  });
});

test.describe('while an update waits for a refresh', () => {
  test('says so, and Update now goes on to the start screen', async ({
    page,
  }) => {
    await start(page, { state: 'waiting' });
    await expect(h1(page)).toHaveText(en.engineSetup.waitingHeading);
    await expect(page.locator('p.message')).toHaveText(
      en.engineSetup.waitingMessage,
    );

    await page.getByRole('button', { name: en.engineSetup.updateNow }).click();

    await expect(h1(page)).not.toHaveText(en.engineSetup.waitingHeading);
    expect(await page.evaluate(() => window.__calls)).toEqual(['updateNow']);
  });
});

const cases = [
  { failure: 'offline', text: en.engineSetup.failure.offline, repair: false },
  {
    failure: 'check_failed',
    text: en.engineSetup.failure.checkFailed,
    repair: true,
  },
  {
    failure: 'would_not_start',
    text: en.engineSetup.failure.wouldNotStart,
    repair: true,
  },
] as const;

for (const item of cases) {
  test.describe(`when the setup failed: ${item.failure}`, () => {
    test('shows its message with Try again, and Repair where it applies', async ({
      page,
    }) => {
      await start(page, {
        state: 'failed',
        failure: item.failure,
        repair: item.repair,
      });

      await expect(h1(page)).toHaveText(en.engineSetup.failedHeading);
      const message = page.locator('p.message');
      await expect(message).toHaveText(item.text);
      await expect(message).toBeVisible();
      await expect(message).toBeFocused();
      await expect(
        page.getByRole('button', { name: en.common.tryAgain }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: en.engineSetup.repair }),
      ).toHaveCount(item.repair ? 1 : 0);
      await expect(page.locator('body')).not.toContainText(/\buv\b|\bian\b/i);
    });

    test('goes to the start screen after Try again', async ({ page }) => {
      await start(page, {
        state: 'failed',
        failure: item.failure,
        repair: item.repair,
      });

      await page.getByRole('button', { name: en.common.tryAgain }).click();

      await expect(
        page.getByRole('heading', { name: en.engineSetup.failedHeading }),
      ).toHaveCount(0);
      await expect(h1(page)).toBeVisible();
      expect(await page.evaluate(() => window.__calls)).toEqual(['retry']);
    });
  });
}

test('Repair asks the shell to repair', async ({ page }) => {
  await start(page, {
    state: 'failed',
    failure: 'check_failed',
    repair: true,
  });

  await page.getByRole('button', { name: en.engineSetup.repair }).click();

  await expect(
    page.getByRole('heading', { name: en.engineSetup.failedHeading }),
  ).toHaveCount(0);
  expect(await page.evaluate(() => window.__calls)).toEqual(['repair']);
});
