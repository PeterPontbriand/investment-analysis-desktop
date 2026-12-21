// The Engine panel in Settings and the stopped screen (GUI.7c), against a mock
// engine that keeps the status and the applications between requests, and a
// stand-in for the shell's service commands.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import {
  engineOrigin,
  engineUrl,
  mockEngine,
  type Handler,
} from './engine-mock.ts';
import { references } from '../fixtures/api/data.ts';
import { failure, ok } from '../fixtures/api/server.ts';
import type { components } from '../../src/api/schema.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

type ClientDocument = components['schemas']['ClientDocument'];
type Scope = components['schemas']['Scope'];

const words = en.engineCare;

type CareWindow = {
  engineKeepsRunning: boolean;
  careCalls: string[];
  engineCareScript: unknown;
};

const ownClient: ClientDocument = {
  schema_version: 1,
  client_id: 'own-id',
  created_at: '2026-12-12T18:00:00Z',
  name: 'Desktop',
  origin: 'tauri://localhost',
  scopes: ['read', 'analyze', 'edit', 'admin', 'engine_admin'],
  user_id: 'user-1',
};
const otherClient: ClientDocument = {
  schema_version: 1,
  client_id: 'other-id',
  created_at: '2026-12-15T09:00:00Z',
  name: 'Assistant',
  origin: null,
  scopes: ['read', 'analyze', 'admin'],
  user_id: 'user-1',
};

// The engine's status and applications. `busy` makes a stop that waits for no
// refresh answer 409, as the engine does while a refresh runs.
function engineHandler(state: {
  busy: boolean;
  clients: ClientDocument[];
}): Handler {
  const scopeTerms: Record<Scope, string> = {
    read: 'scope-read',
    analyze: 'scope-analyze',
    edit: 'scope-edit',
    admin: 'scope-admin',
    engine_admin: 'scope-engine-admin',
  };
  return (url, { method, body }) => {
    if (url.pathname === '/v1/help/references')
      return ok({
        ...references,
        code_sets: { ...references.code_sets, Scope: scopeTerms },
      });
    if (url.pathname === '/v1/service' && method === 'GET')
      return ok({
        schema_version: 1,
        engine_version: '0.2.0a15',
        started_at: '2026-12-20T14:00:00Z',
        running_refresh_id: state.busy ? 'refresh-1' : null,
        queued_refresh_ids: state.busy ? ['refresh-2'] : [],
        next_scheduled_run: '2026-12-21T23:30:00Z',
        latest_error: {
          occurred_at: '2026-12-20T15:00:00Z',
          reason_code: 'provider_unreachable',
          request_id: 'request-7',
        },
      });
    if (url.pathname === '/v1/service/stop' && method === 'POST') {
      const request = body as { when_idle: boolean };
      if (request.when_idle && state.busy)
        return failure(409, 'operation_in_progress', 'A refresh runs.');
      return { ...ok({ schema_version: 1, state: 'stopping' }), status: 202 };
    }
    if (url.pathname === '/v1/clients' && method === 'GET')
      return ok({ schema_version: 1, clients: state.clients });
    const one = /^\/v1\/clients\/([^/]+)$/.exec(url.pathname);
    if (one === null) return undefined;
    const current = state.clients.find((c) => c.client_id === one[1]);
    if (current === undefined)
      return failure(404, 'client_not_found', 'No such client.');
    if (method === 'PATCH') {
      const changed = {
        ...current,
        scopes: (body as { scopes: Scope[] }).scopes,
      };
      state.clients = state.clients.map((c) => (c === current ? changed : c));
      return ok(changed);
    }
    if (method === 'DELETE') {
      state.clients = state.clients.filter((c) => c !== current);
      return ok(current);
    }
    return undefined;
  };
}

async function start(
  page: Page,
  state: { busy: boolean; clients: ClientDocument[] },
  options: { startRefused?: boolean } = {},
) {
  await page.addInitScript(
    ({ origin, startRefused }) => {
      const w = window as unknown as CareWindow;
      w.engineKeepsRunning = true;
      w.careCalls = [];
      let loginStart = true;
      const care = () => ({ loginStart, clientId: 'own-id' });
      w.engineCareScript = {
        read: () => Promise.resolve(care()),
        setLoginStart: (enabled: boolean) => {
          w.careCalls.push(`login:${enabled}`);
          loginStart = enabled;
          return Promise.resolve(care());
        },
        makeReport: () => {
          w.careCalls.push('report');
          return Promise.resolve('/logs/diagnostics-1.json');
        },
        reveal: (path: string) => {
          w.careCalls.push(`reveal:${path}`);
          return Promise.resolve();
        },
        start: () => {
          w.careCalls.push('start');
          return Promise.resolve(
            startRefused
              ? { state: 'timed_out' }
              : {
                  state: 'ready',
                  baseUrl: origin,
                  token: 'test-token',
                  keepsRunning: true,
                },
          );
        },
      };
    },
    { origin: engineOrigin, startRefused: options.startRefused === true },
  );
  const engine = await mockEngine(page, engineHandler(state));
  await page.goto(engineUrl);
  await page
    .getByRole('navigation')
    .getByRole('link', { name: en.nav.settings })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    en.nav.settings,
  );
  return engine;
}

const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as CareWindow).careCalls);
const panel = (page: Page) => page.getByRole('region', { name: words.heading });

test.describe('the Engine panel', () => {
  // A stop that waits for no refresh is refused with 409 while one runs.
  test.use({ allowedHttpStatuses: [409] });

  test('shows the status and the connected applications', async ({ page }) => {
    const engine = await start(page, {
      busy: false,
      clients: [ownClient, otherClient],
    });
    const section = panel(page);
    await expect(section).toContainText('0.2.0a15');
    await expect(section).toContainText(words.refreshNone);
    await expect(section).toContainText('Request ID: request-7');
    const own = section.getByRole('row').filter({ hasText: 'Desktop' });
    await expect(own.getByRole('button')).toHaveCount(0);
    // The permissions are pills under their own column heading.
    await expect(
      section.getByRole('columnheader', { name: words.columns.permissions }),
    ).toBeVisible();
    const other = section.getByRole('row').filter({ hasText: 'Assistant' });
    await expect(
      other.getByRole('button', { name: words.permissions.button }),
    ).toBeVisible();
    expect(engine.rejected).toEqual([]);
  });

  test('shows that Check again was pressed and when it ended', async ({
    page,
  }) => {
    await start(page, { busy: false, clients: [ownClient] });
    const section = panel(page);
    await expect(section).toContainText('Checked at');
    await section
      .getByRole('button', { name: en.engineSetup.checkAgain })
      .click();
    await expect(
      section.getByRole('button', { name: words.checking }),
    ).toBeVisible();
    await expect(
      section.getByRole('button', { name: en.engineSetup.checkAgain }),
    ).toBeVisible();
  });

  test('turns the start at login on and off, and makes a report', async ({
    page,
  }) => {
    await start(page, { busy: false, clients: [ownClient] });
    const section = panel(page);
    const box = section.getByRole('checkbox', { name: words.loginStart });
    await expect(box).toBeChecked();
    await box.uncheck();
    await expect.poll(() => calls(page)).toContain('login:false');
    await section.getByRole('button', { name: words.report }).click();
    await expect(section).toContainText('/logs/diagnostics-1.json');
    await section.getByRole('button', { name: words.reveal }).click();
    await expect
      .poll(() => calls(page))
      .toContain('reveal:/logs/diagnostics-1.json');
  });

  test('stops with no question when no refresh runs, and starts again', async ({
    page,
  }) => {
    const engine = await start(page, { busy: false, clients: [ownClient] });
    await panel(page).getByRole('button', { name: words.stop }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: words.stopped.heading }),
    ).toBeVisible();
    const stops = await engine.recordedActions('POST', '/v1/service/stop');
    expect(stops[0]?.body).toEqual({ when_idle: true });
    await page.getByRole('button', { name: words.stopped.start }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: en.nav.settings }),
    ).toBeVisible();
    expect(await calls(page)).toContain('start');
    expect(engine.rejected).toEqual([]);
  });

  test('asks first when a refresh runs, and Cancel changes nothing', async ({
    page,
  }) => {
    const engine = await start(page, { busy: true, clients: [ownClient] });
    await panel(page).getByRole('button', { name: words.stop }).click();
    const dialog = page.getByRole('dialog', { name: words.stopBusy.title });
    await expect(dialog).toContainText(words.stopBusy.scheduled);
    await dialog.getByRole('button', { name: en.actions.cancel }).click();
    await expect(dialog).toBeHidden();
    expect(engine.actions('POST', '/v1/service/stop')).toHaveLength(1);
    await panel(page).getByRole('button', { name: words.restart }).click();
    const restart = page.getByRole('dialog', {
      name: words.restartBusy.title,
    });
    await restart
      .getByRole('button', { name: words.restartBusy.confirm })
      .click();
    await expect.poll(() => calls(page)).toContain('start');
    const stops = engine.actions('POST', '/v1/service/stop');
    expect(stops.map((stop) => stop.body)).toEqual([
      { when_idle: true },
      { when_idle: true },
      { when_idle: false },
    ]);
    expect(engine.rejected).toEqual([]);
  });

  test('keeps the stopped screen when the engine would not start', async ({
    page,
  }) => {
    await start(
      page,
      { busy: false, clients: [ownClient] },
      { startRefused: true },
    );
    await panel(page).getByRole('button', { name: words.stop }).click();
    await page.getByRole('button', { name: words.stopped.start }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: words.stopped.heading }),
    ).toBeVisible();
    await expect(
      page.getByRole('alert').or(page.getByText(en.engine.unreachable)),
    ).toBeVisible();
  });

  test('changes the permissions of another application and keeps the ones it holds', async ({
    page,
  }) => {
    const engine = await start(page, {
      busy: false,
      clients: [ownClient, otherClient],
    });
    await panel(page)
      .getByRole('button', { name: words.permissions.button })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Change the permissions of Assistant',
    });
    await expect(dialog.getByRole('checkbox', { name: 'read' })).toBeDisabled();
    await dialog.getByRole('checkbox', { name: /edit/i }).check();
    await dialog.getByRole('checkbox', { name: /analyze/i }).uncheck();
    await dialog
      .getByRole('button', { name: words.permissions.confirm })
      .click();
    const patches = await engine.recordedActions(
      'PATCH',
      '/v1/clients/other-id',
    );
    expect(patches[0]?.body).toEqual({ scopes: ['read', 'edit', 'admin'] });
    expect(engine.rejected).toEqual([]);
  });

  test('removes another application after a question that names it', async ({
    page,
  }) => {
    const engine = await start(page, {
      busy: false,
      clients: [ownClient, otherClient],
    });
    await panel(page)
      .getByRole('button', { name: words.remove.button })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Remove Assistant?' });
    await dialog.getByRole('button', { name: words.remove.confirm }).click();
    await engine.recordedActions('DELETE', '/v1/clients/other-id');
    await expect(
      panel(page).getByRole('row').filter({ hasText: 'Assistant' }),
    ).toHaveCount(0);
  });
});

test('the Engine panel is not shown when the engine is not the shared service', async ({
  page,
}) => {
  await mockEngine(page, engineHandler({ busy: false, clients: [ownClient] }));
  await page.goto(engineUrl);
  await page
    .getByRole('navigation')
    .getByRole('link', { name: en.nav.settings })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    en.nav.settings,
  );
  await expect(page.getByRole('region', { name: words.heading })).toHaveCount(
    0,
  );
});

test('Settings has a Desktop group with a theme choice, then an Engine group', async ({
  page,
}) => {
  await mockEngine(page, engineHandler({ busy: false, clients: [ownClient] }));
  await page.goto(engineUrl);
  await page
    .getByRole('navigation')
    .getByRole('link', { name: en.nav.settings })
    .click();
  const groups = page.getByRole('heading', { level: 2 });
  await expect(groups).toHaveText([en.settings.desktop, en.settings.engine]);
  const desktop = page.getByRole('region', { name: en.settings.desktop });
  await expect(
    desktop.getByRole('heading', { level: 3, name: en.appearance.heading }),
  ).toBeVisible();
  const root = page.locator('html');
  await expect(root).not.toHaveAttribute('data-theme', /.*/);
  await desktop.getByRole('radio', { name: en.appearance.dark }).check();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(28, 28, 26)',
  );
  // The choice stays after a reload.
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: en.nav.settings })
    .click();
  await expect(
    page.getByRole('radio', { name: en.appearance.dark }),
  ).toBeChecked();
  await page.getByRole('radio', { name: en.appearance.system }).check();
  await expect(root).not.toHaveAttribute('data-theme', /.*/);
});
