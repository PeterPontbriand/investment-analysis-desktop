import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../src/api/client.ts';
import { createSample, sampleFollowInterval } from '../../src/api/sample.ts';
import type { SampleDocument } from '../../src/api/sample.ts';

const document = (
  state: SampleDocument['state'],
  done = 0,
): SampleDocument => ({
  schema_version: 1,
  state,
  definition_version: state === 'absent' ? null : 1,
  current_definition_version: 1,
  build:
    state === 'building'
      ? {
          state: 'running',
          completed_steps: done,
          total_steps: 3,
          failure: null,
        }
      : null,
});

describe('the sample cache', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(reads: SampleDocument[]) {
    const queue = [...reads];
    const get = vi.fn(() => Promise.resolve({ data: queue.shift()! }));
    const post = vi.fn(() =>
      Promise.resolve({ data: document('building', 0) }),
    );
    const del = vi.fn(() => Promise.resolve({ data: document('absent') }));
    const sample = createSample(() =>
      Promise.resolve({ get, post, delete: del } as unknown as ApiClient),
    );
    return { sample, get, post, del };
  }

  it('is unknown until read', async () => {
    const { sample } = setup([document('ready')]);
    expect(sample.state.value).toBeNull();
    await sample.load();
    expect(sample.state.value).toBe('ready');
  });

  it('starts a build with one POST and follows it, one read per interval, until it ends', async () => {
    const { sample, get, post } = setup([
      document('building', 1),
      document('building', 2),
      document('ready'),
    ]);
    await sample.build();
    expect(post).toHaveBeenCalledWith('/v1/sample');
    expect(sample.following.value).toBe(true);
    await vi.advanceTimersByTimeAsync(sampleFollowInterval);
    expect(sample.document.value?.build?.completed_steps).toBe(1);
    await vi.advanceTimersByTimeAsync(sampleFollowInterval);
    expect(sample.document.value?.build?.completed_steps).toBe(2);
    await vi.advanceTimersByTimeAsync(sampleFollowInterval);
    expect(sample.state.value).toBe('ready');
    expect(sample.following.value).toBe(false);
    // Nothing is read once it ended.
    await vi.advanceTimersByTimeAsync(sampleFollowInterval * 3);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('follows only one build at a time, and only a build that runs', async () => {
    const { sample, get } = setup([document('building', 1), document('ready')]);
    sample.follow();
    expect(sample.following.value).toBe(false);
    await sample.build();
    sample.follow();
    await vi.advanceTimersByTimeAsync(sampleFollowInterval * 2);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('stops following and keeps the failure when a read fails', async () => {
    const get = vi.fn(() => Promise.reject(new Error('gone')));
    const post = vi.fn(() =>
      Promise.resolve({ data: document('building', 0) }),
    );
    const sample = createSample(() =>
      Promise.resolve({ get, post } as unknown as ApiClient),
    );
    await sample.build();
    await vi.advanceTimersByTimeAsync(sampleFollowInterval);
    expect(sample.following.value).toBe(false);
    expect(sample.followFailure.value).toBeInstanceOf(Error);
  });

  it('removes the sample with one DELETE', async () => {
    const { sample, del } = setup([]);
    await sample.remove();
    expect(del).toHaveBeenCalledWith('/v1/sample');
    expect(sample.state.value).toBe('absent');
  });
});
