import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCommands } from '../../tools/sandbox/commands.ts';
import {
  databaseUrlFor,
  folderStamp,
  applicationEnvironment,
  newSession,
  runSetup,
} from '../../tools/sandbox/setup.ts';
import {
  readVendoredCommit,
  resolveIan,
  resolveIanInUv,
} from '../../tools/engine/source.ts';
import { SandboxStop } from '../../tools/sandbox/stop.ts';
import type { Runner } from '../../tools/engine/types.ts';
import {
  dependencies,
  healthy,
  ianPath,
  json,
  uvBinFolder,
  uvIanPath,
  repositoryRoot,
  sourceRecord,
  vendoredCommit,
} from './sandbox-fixtures.ts';

describe('sources', () => {
  it('reads the commit from the real source record and a fixture', () => {
    expect(readVendoredCommit(sourceRecord)).toBe(vendoredCommit);
    expect(
      readVendoredCommit(readFileSync('vendor/ian/SOURCE.md', 'utf8')),
    ).toMatch(/^[0-9a-f]{40}$/);
    expect(() => readVendoredCommit('no commit here')).toThrow();
  });

  it('resolves ian from IAD_IAN_PATH, else from PATH, else not at all', () => {
    const exists = (path: string) => path === 'C:\\bin\\ian.exe';
    expect(
      resolveIan({ IAD_IAN_PATH: 'X:\\ian.exe' }, 'win32', exists),
    ).toEqual({
      path: 'X:\\ian.exe',
      source: 'IAD_IAN_PATH',
    });
    expect(resolveIan({ PATH: 'C:\\a;C:\\bin\\' }, 'win32', exists)).toEqual({
      path: 'C:\\bin\\ian.exe',
      source: 'PATH',
    });
    expect(
      resolveIan({ IAD_IAN_PATH: '', PATH: 'C:\\a' }, 'win32', exists),
    ).toBe(null);
  });

  // Literal paths: these hold on every runner, whatever the host's platform.
  describe.each([
    {
      name: 'win32',
      separator: ';',
      folders: ['C:\\a', 'C:\\bin\\'],
      expected: 'C:\\bin\\ian.exe',
      uvFolder: 'C:\\Users\\x\\.local\\bin\\',
      uvExpected: 'C:\\Users\\x\\.local\\bin\\ian.exe',
    },
    {
      name: 'linux',
      separator: ':',
      folders: ['/a', '/usr/local/bin/'],
      expected: '/usr/local/bin/ian',
      uvFolder: '/home/x/.local/bin/',
      uvExpected: '/home/x/.local/bin/ian',
    },
  ])('on $name', (c) => {
    it('finds ian on PATH with the platform separator, joiner and file name', () => {
      const exists = (path: string) => path === c.expected;
      expect(
        resolveIan({ PATH: c.folders.join(c.separator) }, c.name, exists),
      ).toEqual({ path: c.expected, source: 'PATH' });
    });

    it("finds ian in uv's command folder with the platform joiner and file name", async () => {
      const run: Runner = () =>
        Promise.resolve({ code: 0, stdout: `${c.uvFolder}\n`, stderr: '' });
      const exists = (path: string) => path === c.uvExpected;
      expect(await resolveIanInUv(run, {}, c.name, exists)).toEqual({
        path: c.uvExpected,
        source: 'uv',
      });
      expect(await resolveIanInUv(run, {}, c.name, () => false)).toBeNull();
    });
  });
});

describe('setup', () => {
  it('names the folder after the time and builds the database URL from it', () => {
    expect(folderStamp(new Date(2026, 0, 2, 3, 4, 5))).toBe('20260102-030405');
    expect(databaseUrlFor('C:\\repo\\.tmp\\sandbox\\x')).toBe(
      'sqlite:///C:/repo/.tmp/sandbox/x/sandbox.sqlite3',
    );
  });

  it('prints one progress line per stage, in order, naming the provider stages', async () => {
    const { deps, progress } = dependencies(healthy());

    await runSetup(deps, newSession());
    expect(progress).toEqual([
      'Folder: creating the throwaway database folder .tmp/sandbox/20261113-090507…',
      'Engine: finding the engine through `ian` and checking its commit…',
      "Database: creating the throwaway database's schema…",
      'Watchlists: creating the Sandbox Empty, Sandbox Scratch and Sandbox Canada watchlists…',
      'Counts: reading back the saved runs, refreshes and watchlists to check their counts…',
      'Sample data: 0 runs, 0 refresh(es), 3 watchlists with 1 entries.',
    ]);
    for (const line of progress) {
      expect(line).not.toContain(repositoryRoot);
      expect(line).not.toMatch(/token|sqlite:/i);
    }
  });

  it('adds the Canadian entry to its own watchlist, offline', async () => {
    const { deps, calls } = dependencies(healthy());
    await runSetup(deps, newSession());
    const add = calls.find((call) => call.args[1] === 'add-selection');
    expect(add?.args).toEqual([
      'watchlist',
      'add-selection',
      'graham-growth',
      'Sandbox Canada',
      'WCN.TO',
      '--expected-growth',
      '5',
      '--aaa-yield',
      '4.5',
    ]);
    expect(
      calls.some(
        (call) => call.args[0] === 'runs' && call.args[1] === 'refresh',
      ),
    ).toBe(false);
  });

  it('runs every stage on a healthy engine and uses the throwaway database for each command', async () => {
    const { deps, calls, folders } = dependencies(healthy());
    const before = process.env.IAN_DATABASE_URL;
    const session = newSession();

    await runSetup(deps, session);

    expect(session.data).toEqual({
      watchlists: 3,
      entries: 1,
      runs: 0,
      refreshes: 0,
    });
    expect(session.engineCommit).toBe(vendoredCommit.slice(0, 7));
    expect(session.ianPath).toBe(ianPath);
    expect(session.throwawayFolder).toBe('.tmp/sandbox/20261113-090507');
    // The throwaway folder and the engine's three folders inside it.
    expect(folders).toHaveLength(4);
    // The engine's folders use forward slashes, which the engine's settings
    // loader accepts on Windows too.
    const throwaway = (folders[0] ?? '').split('\\').join('/');
    expect(session.engineFolders).toEqual({
      IAN_CONFIG_DIR: `${throwaway}/config`,
      IAN_DATA_DIR: `${throwaway}/data`,
      IAN_LOG_DIR: `${throwaway}/logs`,
    });
    expect(folders.slice(1).sort()).toEqual(
      Object.values(session.engineFolders ?? {}).sort(),
    );
    // Every command that changes data gets the throwaway database and the
    // throwaway settings, data and log folders, never the real ones.
    const later = calls.filter((call) => call.args[0] === 'watchlist');
    expect(later.length).toBeGreaterThan(0);
    for (const call of later) {
      expect(call.options?.env?.IAN_DATABASE_URL).toBe(session.databaseUrl);
      expect(call.options?.env?.IAN_CONFIG_DIR).toBe(
        session.engineFolders?.IAN_CONFIG_DIR,
      );
      expect(call.options?.env?.IAN_DATA_DIR).toBe(
        session.engineFolders?.IAN_DATA_DIR,
      );
      expect(call.options?.env?.IAN_LOG_DIR).toBe(
        session.engineFolders?.IAN_LOG_DIR,
      );
    }
    expect(session.databaseUrl).toMatch(
      /^sqlite:\/\/\/.*\/\.tmp\/sandbox\/20261113-090507\/sandbox\.sqlite3$/,
    );
    expect(process.env.IAN_DATABASE_URL).toBe(before);
  });

  async function stopsAt(
    script: Parameters<typeof healthy>[0],
    expectedStep: string,
    message: string | RegExp,
    options: { pathless?: boolean } = {},
  ) {
    const { deps } = dependencies(
      healthy(script),
      {},
      {
        ...(options.pathless ? { env: { PATH: '' } } : {}),
      },
    );
    const session = newSession();
    const error = await runSetup(deps, session).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(SandboxStop);
    expect((error as SandboxStop).step).toBe(expectedStep);
    expect((error as SandboxStop).message).toMatch(message);
    return session;
  }

  it.each(['C:/tools/ian.cmd', 'C:/tools/IAN.BAT'])(
    'stops when IAD_IAN_PATH names a batch file (%s)',
    async (path) => {
      const { deps } = dependencies(
        healthy(),
        {},
        { env: { IAD_IAN_PATH: path } },
      );
      const error = await runSetup(deps, newSession()).then(
        () => null,
        (caught: unknown) => caught,
      );
      expect((error as SandboxStop).step).toBe('Engine');
      expect((error as SandboxStop).message).toMatch(
        /without a shell.*executable \(\.exe\), not a \.cmd or \.bat file/,
      );
    },
  );

  it('stops when ian cannot be found', async () => {
    await stopsAt(
      () => undefined,
      'Engine',
      /not found on PATH or in uv's command folder/,
      {
        pathless: true,
      },
    );
  });

  describe('finding ian', () => {
    const uvAnswers = (call: { file: string }) =>
      call.file === 'uv'
        ? { code: 0, stdout: `${uvBinFolder}\n`, stderr: '' }
        : undefined;
    const uvFiles = { [uvIanPath]: '' };

    it('prefers IAD_IAN_PATH, then PATH, and asks uv only when both fail', async () => {
      const configured = join(uvBinFolder, 'custom-ian');
      const first = dependencies(healthy(uvAnswers), uvFiles, {
        env: { IAD_IAN_PATH: configured, PATH: resolve('fake-bin') },
      });
      const one = newSession();
      await runSetup(first.deps, one);
      expect([one.ianSource, one.ianPath]).toEqual([
        'IAD_IAN_PATH',
        configured,
      ]);
      expect(first.calls.some((call) => call.file === 'uv')).toBe(false);

      const second = dependencies(healthy(uvAnswers), uvFiles);
      const two = newSession();
      await runSetup(second.deps, two);
      expect([two.ianSource, two.ianPath]).toEqual(['PATH', ianPath]);
      expect(second.calls.some((call) => call.file === 'uv')).toBe(false);

      const third = dependencies(healthy(uvAnswers), uvFiles, {
        env: { PATH: '' },
      });
      const three = newSession();
      await runSetup(third.deps, three);
      expect([three.ianSource, three.ianPath]).toEqual(['uv', uvIanPath]);
      const uvCall = third.calls.find((call) => call.file === 'uv');
      expect(uvCall?.args).toEqual(['tool', 'dir', '--bin']);
    });

    it.each([
      ['uv is missing', { code: null, stdout: '', stderr: 'spawn uv ENOENT' }],
      ['uv fails', { code: 2, stdout: '', stderr: 'no' }],
      ['uv names an empty folder', { code: 0, stdout: '\n', stderr: '' }],
    ])('stops with the not-found message when %s', async (_name, answer) => {
      await stopsAt(
        (call) => (call.file === 'uv' ? answer : undefined),
        'Engine',
        /was not found on PATH or in uv's command folder\. Follow the engine's installation guide, "Make the `ian` command available" step, then open a new terminal and try again\./,
        { pathless: true },
      );
    });

    it('stops when uv names a folder that holds no ian', async () => {
      await stopsAt(uvAnswers, 'Engine', /not found on PATH or in uv's/, {
        pathless: true,
      });
    });

    it('gives IAD_IAN_PATH to the application only, and only for ian from uv', async () => {
      const { deps, calls } = dependencies(healthy(uvAnswers), uvFiles, {
        env: { PATH: '', KEEP: 'yes' },
      });
      const before = process.env.IAD_IAN_PATH;
      const session = newSession();
      await runSetup(deps, session);

      const application = applicationEnvironment({ KEEP: 'yes' }, session);
      expect(application.IAD_IAN_PATH).toBe(uvIanPath);
      expect(application.IAN_DATABASE_URL).toBe(session.databaseUrl);
      expect(application.IAN_CONFIG_DIR).toBe(
        session.engineFolders?.IAN_CONFIG_DIR,
      );
      expect(application.IAN_DATA_DIR).toBe(
        session.engineFolders?.IAN_DATA_DIR,
      );
      expect(application.IAN_LOG_DIR).toBe(session.engineFolders?.IAN_LOG_DIR);
      expect(application.VITE_IAD_SANDBOX).toBe('1');
      // No command the tool ran, and not the tool's own environment, has it.
      for (const call of calls)
        expect(call.options?.env?.IAD_IAN_PATH).toBeUndefined();
      expect(deps.env.IAD_IAN_PATH).toBeUndefined();
      expect(deps.env.VITE_IAD_SANDBOX).toBeUndefined();
      expect(process.env.IAD_IAN_PATH).toBe(before);

      const onPath = newSession();
      await runSetup(dependencies(healthy()).deps, onPath);
      expect(applicationEnvironment({}, onPath).IAD_IAN_PATH).toBeUndefined();
    });
  });

  it('stops, keeping the log so far, when a setup command fails', async () => {
    const session = await stopsAt(
      (call) =>
        call.args[0] === 'watchlist' && call.args[1] === 'create'
          ? { code: 1, stdout: 'x', stderr: 'y' }
          : undefined,
      'Watchlists',
      /Watchlists failed/,
    );
    expect(session.log.at(-1)?.command).toBe(
      'ian watchlist create "Sandbox Empty"',
    );
  });

  it.each([
    ['runs', { items: [{ n: 1 }], has_more: false }],
    [
      'refreshes',
      { items: [{ run_count: 3, outcome_counts: { completed: 3 } }] },
    ],
    [
      'watchlists',
      { items: [{ entry_count: 4 }, { entry_count: 0 }, { entry_count: 1 }] },
    ],
  ] as const)(
    "stops when the %s counts are not the setup's",
    async (which, body) => {
      const command = readCommands[which].join(' ');
      await stopsAt(
        (call) => (call.args.join(' ') === command ? json(body) : undefined),
        'Counts',
        /should leave 3 watchlists with one entry/,
      );
    },
  );
});
