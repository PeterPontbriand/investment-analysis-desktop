import { describe, expect, it } from 'vitest';
import {
  PinStop,
  buildPin,
  parseEngineOption,
  parseEnginePin,
  sha256,
  type Dependencies,
} from '../../tools/engine-pin/build.ts';
import type { RunResult } from '../../tools/engine/types.ts';

const vendored = 'c'.repeat(40);
const root = '/repo';
const engine = '/engine';
const slash = (path: string) => path.split(String.fromCharCode(92)).join('/');

function fakes(head = vendored) {
  const files = new Map<string, string>([
    [
      `${root}/src-tauri/engine-pin.json`,
      JSON.stringify({
        engine_version: '0.0.1',
        python: '3.12',
        source_dir: 'engine-dev',
        wheel: { file: 'old.whl', sha256: 'x' },
        requirements: { file: 'requirements.txt', sha256: 'x' },
      }),
    ],
    [`${root}/vendor/ian/SOURCE.md`, `- **Commit:** \`${vendored}\`\n`],
    [`${engine}/pyproject.toml`, '[project]\nname = "e"\nversion = "9.8.7"\n'],
    [`${root}/src-tauri/engine-dev/old.whl`, 'old'],
  ]);
  const calls: string[] = [];
  const ok = (stdout: string): RunResult => ({ code: 0, stdout, stderr: '' });
  const deps: Dependencies = {
    run: (file, args) => {
      calls.push(`${file} ${args.join(' ')}`);
      if (file === 'git') return Promise.resolve(ok(`${head}\n`));
      if (args[0] === 'build') {
        files.set(
          `${root}/src-tauri/engine-dev/e-9.8.7-py3-none-any.whl`,
          'wheel',
        );
        return Promise.resolve(ok(''));
      }
      return Promise.resolve(ok('pkg==1 \\n    --hash=sha256:abc\n'));
    },
    readText: (path) => {
      const text = files.get(slash(path));
      if (text === undefined) throw new Error(`no ${path}`);
      return text;
    },
    writeText: (path, text) => void files.set(slash(path), text),
    readBytes: (path) => new TextEncoder().encode(files.get(slash(path)) ?? ''),
    listFolder: (path) =>
      [...files.keys()]
        .filter((key) => key.startsWith(`${slash(path)}/`))
        .map((key) => key.slice(slash(path).length + 1)),
    removeFile: (path) => void files.delete(slash(path)),
    makeFolder: () => {},
    repositoryRoot: root,
    engineFolder: () => Promise.resolve(engine),
    print: () => {},
  };
  return { deps, files, calls };
}

describe('the engine pin builder', () => {
  it('rewrites the version and both checksums from the build', async () => {
    const { deps, files, calls } = fakes();

    const pin = await buildPin(deps);

    expect(pin.engine_version).toBe('9.8.7');
    expect(pin.wheel).toEqual({
      file: 'e-9.8.7-py3-none-any.whl',
      sha256: sha256(new TextEncoder().encode('wheel')),
    });
    expect(pin.requirements.sha256).toBe(
      sha256(new TextEncoder().encode('pkg==1 \\n    --hash=sha256:abc\n')),
    );
    expect(files.has(`${root}/src-tauri/engine-dev/old.whl`)).toBe(false);
    expect(
      parseEnginePin(files.get(`${root}/src-tauri/engine-pin.json`)!)
        .engine_version,
    ).toBe('9.8.7');
    expect(calls).toContain(
      'uv export --frozen --no-dev --no-emit-project --format requirements-txt',
    );
  });

  it('refuses a checkout at a different commit and builds nothing', async () => {
    const { deps, calls } = fakes('d'.repeat(40));

    await expect(buildPin(deps)).rejects.toThrow(PinStop);

    expect(calls.some((call) => call.startsWith('uv'))).toBe(false);
  });

  it('reads the --engine option', () => {
    expect(parseEngineOption([])).toBeNull();
    expect(parseEngineOption(['--engine', '/x'])).toBe('/x');
    expect(() => parseEngineOption(['--x'])).toThrow(PinStop);
  });
});
