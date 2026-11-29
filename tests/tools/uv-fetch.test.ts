import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FetchStop,
  archiveFor,
  binaryName,
  fetchUv,
  hostTriple,
  parsePin,
  parseTarget,
  sha256,
  type Dependencies,
} from '../../tools/uv/fetch.ts';

const realPin = parsePin(
  readFileSync(
    join(import.meta.dirname, '../../src-tauri/uv-pin.json'),
    'utf8',
  ),
);
const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const triple = 'x86_64-unknown-linux-gnu';
const archiveBytes = new TextEncoder().encode('pretend archive');

function setup(overrides: Partial<Dependencies> = {}) {
  const binaries = mkdtempSync(join(tmpdir(), 'iad-uv-test-'));
  folders.push(binaries);
  const pin = {
    version: '1.2.3',
    base_url: 'https://example.invalid/releases/1.2.3',
    archives: {
      [triple]: { file: `uv-${triple}.tar.gz`, sha256: sha256(archiveBytes) },
    },
  };
  const downloads: string[] = [];
  const printed: string[] = [];
  const deps: Dependencies = {
    pin,
    binaries,
    download: (url) => {
      downloads.push(url);
      return Promise.resolve(archiveBytes);
    },
    extract: (_archive, folder) => {
      writeFileSync(join(folder, 'uv'), 'the uv executable');
    },
    print: (line) => printed.push(line),
    ...overrides,
  };
  return { deps, binaries, downloads, printed };
}

describe('the uv pin', () => {
  it('names an archive for each of the six targets', () => {
    expect(realPin.version).toBe('0.13.10');
    expect(Object.keys(realPin.archives).sort()).toEqual([
      'aarch64-apple-darwin',
      'aarch64-pc-windows-msvc',
      'aarch64-unknown-linux-gnu',
      'x86_64-apple-darwin',
      'x86_64-pc-windows-msvc',
      'x86_64-unknown-linux-gnu',
    ]);
    for (const archive of Object.values(realPin.archives))
      expect(archive.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('maps a target triple to its archive', () => {
    expect(archiveFor(realPin, 'x86_64-pc-windows-msvc').file).toBe(
      'uv-x86_64-pc-windows-msvc.zip',
    );
    expect(archiveFor(realPin, 'aarch64-apple-darwin').file).toBe(
      'uv-aarch64-apple-darwin.tar.gz',
    );
    expect(() => archiveFor(realPin, 'riscv64-unknown-linux-gnu')).toThrow(
      FetchStop,
    );
  });

  it('maps the host to a triple and names the binary as Tauri expects', () => {
    expect(hostTriple('win32', 'x64')).toBe('x86_64-pc-windows-msvc');
    expect(hostTriple('darwin', 'arm64')).toBe('aarch64-apple-darwin');
    expect(hostTriple('linux', 'x64')).toBe('x86_64-unknown-linux-gnu');
    expect(binaryName('x86_64-pc-windows-msvc')).toBe(
      'uv-x86_64-pc-windows-msvc.exe',
    );
    expect(binaryName(triple)).toBe(`uv-${triple}`);
  });

  it('reads the --target option', () => {
    expect(parseTarget([])).toBeNull();
    expect(parseTarget(['--target', triple])).toBe(triple);
    expect(() => parseTarget(['--bogus'])).toThrow(FetchStop);
  });
});

describe('fetchUv', () => {
  it('downloads, verifies and writes the binary and its record', async () => {
    const { deps, binaries, downloads } = setup();

    expect(await fetchUv(deps, triple)).toBe('fetched');

    expect(downloads).toEqual([
      `https://example.invalid/releases/1.2.3/uv-${triple}.tar.gz`,
    ]);
    expect(readFileSync(join(binaries, `uv-${triple}`), 'utf8')).toBe(
      'the uv executable',
    );
  });

  it('refuses a checksum mismatch and writes nothing', async () => {
    const { deps, binaries } = setup({
      download: () => Promise.resolve(new TextEncoder().encode('tampered')),
    });

    await expect(fetchUv(deps, triple)).rejects.toThrow(/not the pinned/);

    expect(existsSync(join(binaries, `uv-${triple}`))).toBe(false);
  });

  it('does nothing when the binary is there for the pinned archive', async () => {
    const first = setup();
    await fetchUv(first.deps, triple);
    const second = setup({ binaries: first.binaries, pin: first.deps.pin });

    expect(await fetchUv(second.deps, triple)).toBe('skipped');

    expect(second.downloads).toEqual([]);
  });

  it('fetches again when the recorded checksum is not the pinned one', async () => {
    const first = setup();
    await fetchUv(first.deps, triple);
    writeFileSync(join(first.binaries, `uv-${triple}.sha256`), 'old\n');

    expect(await fetchUv(first.deps, triple)).toBe('fetched');
  });
});
