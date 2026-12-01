import { describe, expect, it } from 'vitest';
import { engineMessages, readAbout } from '../../tools/engine/engine.ts';
import { readPinnedEngineVersion } from '../../tools/engine/source.ts';
import { aboutJson } from './sandbox-fixtures.ts';

const packageAbout = aboutJson({
  engine_version: '0.2.0a1',
  installation_folder: null,
  commit: null,
  uncommitted_changes: null,
});
const runner = async () => packageAbout;

describe('an engine installed as a package', () => {
  it('stops the tools that need a checkout', async () => {
    await expect(readAbout(runner, 'ian', {})).rejects.toThrow(
      engineMessages.installedAsPackage(),
    );
  });

  it('is accepted, with an empty commit, by the real-engine suite', async () => {
    const about = await readAbout(runner, 'ian', {}, () => {}, true);

    expect(about.engineVersion).toBe('0.2.0a1');
    expect(about.commit).toBe('');
  });
});

describe('the pinned engine version', () => {
  it('is read from the pin', () => {
    expect(readPinnedEngineVersion('{"engine_version": "0.2.0a1"}')).toBe(
      '0.2.0a1',
    );
  });

  it('must be there', () => {
    expect(() => readPinnedEngineVersion('{}')).toThrow(/no engine version/);
  });
});
