// A real `ian serve` on a throwaway database for each worker, with the data the
// real-engine tests read. Nothing here uses the contributor's own database:
// every engine and every command gets IAN_DATABASE_URL for a new file under
// .tmp/engine-tests/.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { run } from '../../../tools/engine/process.ts';
import type { components } from '../../../src/api/schema.ts';
import { test as base, expect } from '../fixtures.ts';
import { appPort } from './port.ts';
import en from '../../../src/locales/en.json' with { type: 'json' };

export const appOrigin = `http://127.0.0.1:${appPort}`;

type Schemas = components['schemas'];

export type Profile = Schemas['InstrumentProfileDocument'];

// A ticker every provider lists, used to read what the engine serves for a
// real company without naming the company.
export const knownTicker = 'KO';
// A mistyped ticker no provider lists, and unlikely ever to be listed.
export const unknownTicker = 'ZZZZQ';
// The watchlist the setup creates, holding an entry for the known ticker.
export const watchlistName = 'Engine Tests';

export type Reply<T> = { status: number; body: T };

export type RealEngine = {
  origin: string;
  token: string;
  // The engine's answer to a request, as the application would see it. The
  // optional name is the workspace the request works in; none is the user's own.
  get<T = unknown>(path: string, workspace?: string): Promise<Reply<T>>;
  post<T = unknown>(path: string, body?: unknown): Promise<Reply<T>>;
  put<T = unknown>(path: string, body?: unknown): Promise<Reply<T>>;
  delete<T = unknown>(path: string): Promise<Reply<T>>;
  // An `ian` command on the throwaway database.
  cli(args: string[]): Promise<{ code: number | null; output: string }>;
  // False when the data providers could not be reached from this machine.
  providers: boolean;
  // The id of a saved run of the known ticker; null when none could be saved.
  savedRunId: string | null;
  // The provider names the engine lists, by provider id.
  providerName(providerId: string | null): string | null;
  // The name the engine gives a code of a code set, from its help documents.
  termName(codeSet: string, code: string): Promise<string>;
  // The name of a glossary term by its id.
  termById(termId: string): Promise<string>;
};

// The engine keeps the user's name and email, and the sample workspaces, in its
// settings and data folders, so each worker gets folders of its own and never
// touches the contributor's. The command line still reads an SEC identity from
// SEC_USER_AGENT, which a run without an identity removes (see the README of
// this folder).
const isolated = (env: NodeJS.ProcessEnv, folder: string) => {
  const settings = join(folder, 'settings');
  const data = join(folder, 'data');
  mkdirSync(settings, { recursive: true });
  mkdirSync(data, { recursive: true });
  const next: NodeJS.ProcessEnv = {
    ...env,
    IAN_CONFIG_DIR: settings,
    IAN_DATA_DIR: data,
  };
  if (process.env.IAD_ENGINE_TEST_WITHOUT_SEC === '1')
    delete next.SEC_USER_AGENT;
  return next;
};

// The name and the email of an identity written as the command line reads it:
// the name, then the email as the last word. Null when it has no such email.
const userOf = (text: string): { name: string; email: string } | null => {
  const words = text.trim().split(/\s+/);
  const email = words.pop() ?? '';
  const name = words.join(' ');
  return name !== '' && email.includes('@') ? { name, email } : null;
};

function stopEngine(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.pid === undefined) return resolve();
    child.once('close', () => resolve());
    // The server runs until its standard input closes.
    child.stdin?.end();
    setTimeout(() => {
      if (child.exitCode !== null) return;
      // On Windows the launcher starts the engine through uv, so end the tree.
      if (process.platform === 'win32')
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
        });
      else child.kill('SIGTERM');
    }, 5000);
    setTimeout(resolve, 15_000);
  });
}

async function startEngine(
  ian: string,
  env: NodeJS.ProcessEnv,
): Promise<{ child: ChildProcess; origin: string; token: string }> {
  const child = spawn(
    ian,
    ['serve', '--port', '0', '--allow-origin', appOrigin],
    { env, shell: false, stdio: ['pipe', 'pipe', 'pipe'] },
  );
  let stderr = '';
  child.stderr?.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  const line = await new Promise<string>((resolve, reject) => {
    let buffered = '';
    const timer = setTimeout(
      () => reject(new Error(`ian serve printed no address. ${stderr}`)),
      60_000,
    );
    child.stdout?.on('data', (chunk: Buffer) => {
      buffered += chunk.toString();
      const end = buffered.indexOf('\n');
      if (end >= 0) {
        clearTimeout(timer);
        resolve(buffered.slice(0, end));
      }
    });
    child.on('error', (error) => reject(error));
    child.on('close', () =>
      reject(new Error(`ian serve ended at start. ${stderr}`)),
    );
  });
  const { port, token } = JSON.parse(line) as { port: number; token: string };
  return { child, origin: `http://127.0.0.1:${port}`, token };
}

export const test = base.extend<
  object,
  { engine: RealEngine; workerFolder: string }
>({
  workerFolder: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use, workerInfo) => {
      const folder = join(
        process.env.IAD_ENGINE_TEST_FOLDER ?? '',
        `${workerInfo.project.name}-${workerInfo.workerIndex}`,
      );
      mkdirSync(folder, { recursive: true });
      await use(folder);
    },
    { scope: 'worker' },
  ],
  engine: [
    async ({ workerFolder }, use) => {
      const ian = process.env.IAD_ENGINE_TEST_IAN ?? '';
      const env = isolated(
        {
          ...process.env,
          IAN_DATABASE_URL: `sqlite:///${workerFolder.split('\\').join('/')}/engine-tests.sqlite3`,
        },
        workerFolder,
      );
      const cli: RealEngine['cli'] = async (args) => {
        const result = await run(ian, args, { env });
        return {
          code: result.code,
          output: `${result.stdout}${result.stderr}`,
        };
      };
      const upgraded = await cli(['db', 'upgrade']);
      if (upgraded.code !== 0)
        throw new Error(`ian db upgrade failed: ${upgraded.output}`);
      const started = await startEngine(ian, env);
      const call = async <T>(
        method: 'GET' | 'POST' | 'PUT' | 'DELETE',
        path: string,
        body?: unknown,
        workspace?: string,
      ): Promise<Reply<T>> => {
        const response = await fetch(`${started.origin}${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${started.token}`,
            'Accept-Language': 'en',
            ...(workspace === undefined ? {} : { 'IAN-Workspace': workspace }),
            ...(body === undefined
              ? {}
              : { 'Content-Type': 'application/json' }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        return { status: response.status, body: (await response.json()) as T };
      };
      const get = <T>(path: string, workspace?: string) =>
        call<T>('GET', path, undefined, workspace);
      // A contributor who has an SEC identity for the command line gets the same
      // one as the worker's user, so a lookup stores profiles (the server never
      // reads the variable).
      const identity = userOf(env.SEC_USER_AGENT ?? '');
      if (identity !== null) await call('PUT', '/v1/users/me', identity);
      const info = (await get<Schemas['InfoDocument']>('/v1/info')).body;
      const names = new Map(
        info.providers.map((provider) => [provider.id, provider.name]),
      );
      const engine: RealEngine = {
        origin: started.origin,
        token: started.token,
        get,
        post: (path, body) => call('POST', path, body),
        put: (path, body) => call('PUT', path, body),
        delete: (path) => call('DELETE', path),
        cli,
        providers: false,
        savedRunId: null,
        providerName: (id) => (id === null ? null : (names.get(id) ?? id)),
        termById: async (termId) => {
          const index = (await get<Schemas['HelpIndexDocument']>('/v1/help'))
            .body;
          const term = index.groups
            .flatMap((group) => group.terms)
            .find((item) => item.id === termId);
          if (term === undefined)
            throw new Error(`The engine lists no term ${termId}.`);
          return term.name;
        },
        termName: async (codeSet, code) => {
          const references = (
            await get<Schemas['HelpReferencesDocument']>('/v1/help/references')
          ).body;
          const termId = references.code_sets[codeSet]?.[code];
          if (termId === undefined)
            throw new Error(`The engine names no term for ${codeSet} ${code}.`);
          return engine.termById(termId);
        },
      };
      // The data every test reads. With an SEC identity a lookup stores the known
      // ticker's profile; without one it only answers. When no provider answers,
      // the tests that need providers are skipped.
      engine.providers =
        (await engine.post(`/v1/instrument-profiles/${knownTicker}/lookup`))
          .status === 200;
      await cli(['watchlist', 'create', watchlistName]);
      await cli([
        'watchlist',
        'add-selection',
        'momentum',
        watchlistName,
        knownTicker,
      ]);
      if (engine.providers) {
        await cli(['momentum', knownTicker, '--save-run']);
        const runs = await get<Schemas['RunsListDocument']>(
          `/v1/runs?ticker=${knownTicker}`,
        );
        engine.savedRunId = runs.body.items[0]?.analysis_run_id ?? null;
      }
      await use(engine);
      await stopEngine(started.child);
    },
    { scope: 'worker', timeout: 300_000 },
  ],
});

// Opens the application against this worker's engine.
export async function openApp(
  page: Page,
  engine: RealEngine,
  options: { firstRun?: boolean } = {},
): Promise<void> {
  // The shared fixtures leave the first-run screen (tests/browser/fixtures.ts);
  // a test about it brings it back.
  if (options.firstRun === true)
    await page.addInitScript(() =>
      localStorage.removeItem('iad.firstRunDismissed'),
    );
  await page.goto(`/#engine=${engine.origin}&token=${engine.token}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

export { expect };

// The application opens on the Overview (D569). A test about a watchlist
// reaches the Watchlists screen through the sidebar.
export async function showWatchlists(page: Page): Promise<void> {
  await page
    .getByRole('navigation', { name: en.nav.label })
    .getByRole('link', { name: en.nav.watchlists })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    en.nav.watchlists,
  );
}
