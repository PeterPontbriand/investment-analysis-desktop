import { describe, expect, it } from 'vitest';
import { ApiError } from '../../src/api/client.ts';
import { createEngineCare } from '../../src/api/engineCare.ts';
import type { EngineConnection } from '../../src/platform/types.ts';

const ready: EngineConnection = {
  state: 'ready',
  baseUrl: 'http://127.0.0.1:1',
  token: 't',
  keepsRunning: true,
};

function control(start: () => Promise<EngineConnection>) {
  const events: string[] = [];
  const care = createEngineCare({
    platform: { start },
    setState: (state) => events.push(`state:${state}`),
    ready: () => events.push('ready'),
  });
  return { care, events };
}

describe('starting a stopped engine', () => {
  it('starts it through the shell and tells the screens to read again', async () => {
    const { care, events } = control(() => Promise.resolve(ready));

    await care.start();

    expect(events).toEqual(['ready']);
  });

  it('stays stopped when the shell cannot start the engine', async () => {
    const { care, events } = control(() =>
      Promise.resolve({ state: 'timed_out' }),
    );

    await expect(care.start()).rejects.toBeInstanceOf(ApiError);

    expect(events).toEqual(['state:stopped']);
  });
});
