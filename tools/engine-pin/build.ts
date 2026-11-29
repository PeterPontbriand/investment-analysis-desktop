// `pnpm engine:pin [--engine <checkout>]`: builds the engine wheel and its
// hashed dependency list from the engine checkout at the vendored commit, writes
// both into src-tauri/engine-dev/ and records their checksums in
// src-tauri/engine-pin.json. Until the engine has a release (GUI.5c) the pin
// points at this local build.
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EngineProblem, locateEngine } from '../engine/engine.ts';
import { fileSystem, run } from '../engine/process.ts';
import { readEngineVersion, readVendoredCommit } from '../engine/source.ts';
import type { Runner } from '../engine/types.ts';

export class PinStop extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PinStop';
  }
}

export type PinFile = { file: string; sha256: string };
export type EnginePin = {
  engine_version: string;
  python: string;
  source_dir: string;
  wheel: PinFile;
  requirements: PinFile;
  note?: string;
};

export const pinNote =
  'Built locally by `pnpm engine:pin` from the vendored engine commit. The wheel checksum matches only the machine that built it, until GUI.5c replaces this source with a release.';

export type Dependencies = {
  run: Runner;
  readText(path: string): string;
  writeText(path: string, text: string): void;
  readBytes(path: string): Uint8Array;
  listFolder(path: string): string[];
  removeFile(path: string): void;
  makeFolder(path: string): void;
  // The folder holding src-tauri/ and vendor/.
  repositoryRoot: string;
  // The engine checkout to build from.
  engineFolder(): Promise<string>;
  print(line: string): void;
};

export function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function parseEnginePin(text: string): EnginePin {
  const value = JSON.parse(text) as Partial<EnginePin> | null;
  if (
    value === null ||
    typeof value !== 'object' ||
    typeof value.engine_version !== 'string' ||
    typeof value.python !== 'string' ||
    typeof value.source_dir !== 'string' ||
    typeof value.wheel?.file !== 'string' ||
    typeof value.requirements?.file !== 'string'
  )
    throw new PinStop('src-tauri/engine-pin.json is not an engine pin.');
  return value as EnginePin;
}

export function parseEngineOption(args: string[]): string | null {
  if (args.length === 0) return null;
  if (args.length === 2 && args[0] === '--engine' && args[1] !== '')
    return args[1]!;
  throw new PinStop('Usage: pnpm engine:pin [--engine <checkout>]');
}

export async function buildPin(deps: Dependencies): Promise<EnginePin> {
  const { run: execute, repositoryRoot } = deps;
  const tauriFolder = join(repositoryRoot, 'src-tauri');
  const pinPath = join(tauriFolder, 'engine-pin.json');
  const existing = parseEnginePin(deps.readText(pinPath));
  const vendored = readVendoredCommit(
    deps.readText(join(repositoryRoot, 'vendor', 'ian', 'SOURCE.md')),
  );
  const engine = await deps.engineFolder();

  const head = await execute('git', ['-C', engine, 'rev-parse', 'HEAD']);
  const commit = head.stdout.trim().toLowerCase();
  if (head.code !== 0 || commit === '')
    throw new PinStop(`${engine} is not a Git checkout.`);
  if (commit !== vendored)
    throw new PinStop(
      `The engine checkout is at ${commit}, not the vendored commit ${vendored} (vendor/ian/SOURCE.md). Switch it with \`git -C <checkout> switch --detach ${vendored}\` and run this again.`,
    );

  const output = join(tauriFolder, existing.source_dir);
  deps.makeFolder(output);
  for (const name of deps.listFolder(output))
    if (name.endsWith('.whl')) deps.removeFile(join(output, name));

  deps.print('Building the engine wheel…');
  const build = await execute('uv', ['build', '--wheel', '--out-dir', output], {
    cwd: engine,
  });
  if (build.code !== 0)
    throw new PinStop(`uv build failed:\n${build.stdout}${build.stderr}`);
  const wheels = deps.listFolder(output).filter((n) => n.endsWith('.whl'));
  if (wheels.length !== 1)
    throw new PinStop(
      `Expected one wheel in ${output}, found ${wheels.length}.`,
    );
  const wheelName = wheels[0]!;

  deps.print('Exporting the hashed dependency list…');
  const exported = await execute(
    'uv',
    [
      'export',
      '--frozen',
      '--no-dev',
      '--no-emit-project',
      '--format',
      'requirements-txt',
    ],
    { cwd: engine },
  );
  if (exported.code !== 0)
    throw new PinStop(
      `uv export failed:\n${exported.stdout}${exported.stderr}`,
    );
  if (!/--hash=sha256:/.test(exported.stdout))
    throw new PinStop('The exported dependency list carries no hashes.');
  const requirementsName = 'requirements.txt';
  deps.writeText(join(output, requirementsName), exported.stdout);

  const version = readEngineVersion(
    deps.readText(join(engine, 'pyproject.toml')),
  );
  if (version === null)
    throw new PinStop("The checkout's pyproject.toml names no version.");

  const pin: EnginePin = {
    engine_version: version,
    python: existing.python,
    source_dir: existing.source_dir,
    wheel: {
      file: wheelName,
      sha256: sha256(deps.readBytes(join(output, wheelName))),
    },
    requirements: {
      file: requirementsName,
      sha256: sha256(deps.readBytes(join(output, requirementsName))),
    },
    note: pinNote,
  };
  deps.writeText(pinPath, `${JSON.stringify(pin, null, 2)}\n`);
  deps.print(`Wrote ${pinPath} for engine ${version}.`);
  return pin;
}

async function main(): Promise<number> {
  const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
  try {
    const option = parseEngineOption(process.argv.slice(2));
    await buildPin({
      run,
      readText: (path) => readFileSync(path, 'utf8'),
      writeText: (path, text) => writeFileSync(path, text, 'utf8'),
      readBytes: (path) => readFileSync(path),
      listFolder: (path) => (existsSync(path) ? readdirSync(path) : []),
      removeFile: (path) => rmSync(path, { force: true }),
      makeFolder: (path) => {
        mkdirSync(path, { recursive: true });
      },
      repositoryRoot: root,
      engineFolder: async () => {
        if (option !== null) return resolve(option);
        const located = await locateEngine({
          run,
          fs: fileSystem,
          env: process.env,
          platform: process.platform,
        });
        return located.about.installationFolder;
      },
      print: (line) => process.stdout.write(`${line}\n`),
    });
    return 0;
  } catch (error) {
    if (!(error instanceof PinStop || error instanceof EngineProblem))
      throw error;
    process.stderr.write(`${error.message}\n`);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = await main();
