import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEngine, engineKey, type Engine } from '../../src/api/engine.ts';
import EngineSetup from '../../src/components/EngineSetup.vue';
import { createAppI18n } from '../../src/i18n/index.ts';
import { applyLocale } from '../../src/i18n/locale.ts';
import type { EngineSetup as SetupState } from '../../src/platform/index.ts';
import { shallowRef } from 'vue';
import { respond } from '../fixtures/api/server.ts';
import en from '../../src/locales/en.json';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke, isTauri: () => false }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: vi.fn() }));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
const { parseEngineSetup, createTauriPlatform } =
  await import('../../src/platform/tauri.ts');

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  invoke.mockReset();
});

const base = { pin_version: '0.1.0', managed: false };

describe('setup state parsing', () => {
  it('reads each state of the setup document', () => {
    expect(parseEngineSetup({ ...base, state: 'idle' })).toEqual({
      state: 'idle',
      pinVersion: '0.1.0',
      managed: false,
    });
    expect(
      parseEngineSetup({ ...base, state: 'installing', step: 'python' }),
    ).toEqual({
      state: 'installing',
      step: 'python',
      pinVersion: '0.1.0',
      managed: false,
    });
    expect(
      parseEngineSetup({
        ...base,
        state: 'failed',
        case: 'check_failed',
        repair: true,
        managed: true,
      }),
    ).toEqual({
      state: 'failed',
      failure: 'check_failed',
      repair: true,
      pinVersion: '0.1.0',
      managed: true,
    });
  });

  it('treats an unknown step or case with care', () => {
    expect(
      parseEngineSetup({ ...base, state: 'installing', step: 'x' }),
    ).toMatchObject({ step: 'connection' });
    expect(
      parseEngineSetup({ ...base, state: 'failed', case: 'x' }),
    ).toMatchObject({ failure: 'would_not_start', repair: false });
    expect(
      parseEngineSetup({ state: 'idle', pin_version: '', managed: false }),
    ).toMatchObject({ pinVersion: null });
  });

  it('asks the shell through its three commands', async () => {
    invoke.mockResolvedValue({ ...base, state: 'idle' });
    const platform = createTauriPlatform();

    await platform.engineSetup();
    await platform.retryEngine();
    await platform.repairEngine();

    expect(invoke.mock.calls.map((call) => call[0])).toEqual([
      'engine_setup',
      'engine_retry',
      'engine_repair',
    ]);
  });
});

function fakePlatform(
  readSetup: () => SetupState,
  connection: Promise<
    { state: 'ready'; baseUrl: string; token: string } | { state: 'not_found' }
  >,
) {
  return {
    engineConnection: () => connection,
    engineStatus: () => Promise.resolve('running' as const),
    engineSetup: vi.fn(() => Promise.resolve(readSetup())),
    retryEngine: vi.fn(() => Promise.resolve()),
    repairEngine: vi.fn(() => Promise.resolve()),
    setWindowTitle: () => Promise.resolve(),
    onCloseRequested: () => {},
    closeWindow: () => Promise.resolve(),
    openExternal: () => Promise.resolve(),
  };
}

const installing: SetupState = {
  state: 'installing',
  step: 'engine',
  pinVersion: '0.1.0',
  managed: false,
};
const ready = { state: 'ready' as const, baseUrl: 'http://x', token: 't' };

describe('the setup poll', () => {
  it('reads the state while the connection is pending and stops at ready', async () => {
    vi.useFakeTimers();
    let release: (value: typeof ready) => void = () => {};
    const platform = fakePlatform(
      () => installing,
      new Promise((resolve) => (release = resolve)),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    );
    const engine = createEngine(platform, () => 'en');

    await vi.advanceTimersByTimeAsync(1600);
    expect(platform.engineSetup.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(engine.setup.value).toEqual({ kind: 'installing', step: 'engine' });

    release(ready);
    await vi.advanceTimersByTimeAsync(0);
    const callsAtReady = platform.engineSetup.mock.calls.length;
    await vi.advanceTimersByTimeAsync(3000);

    expect(engine.setup.value).toEqual({ kind: 'none' });
    // One more read after ready, for the version check; no more polling.
    expect(platform.engineSetup.mock.calls.length).toBeLessThanOrEqual(
      callsAtReady + 1,
    );
  });
});

describe('the version rule', () => {
  function stubInfo(): string {
    const reply = respond(new URL('http://x/v1/info'));
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify(reply.body), {
            status: 200,
            headers: { 'Content-Language': 'en' },
          }),
        ),
      ),
    );
    return (reply.body as { engine_version: string }).engine_version;
  }

  it('shows a managed engine of another version as one that will not start, with Repair', async () => {
    const version = stubInfo();
    const platform = fakePlatform(
      () => ({
        state: 'idle',
        pinVersion: `${version}-other`,
        managed: true,
      }),
      Promise.resolve(ready),
    );

    const engine = createEngine(platform, () => 'en');
    await flushPromises();
    await flushPromises();

    expect(engine.setup.value).toEqual({
      kind: 'failed',
      failure: 'would_not_start',
      repair: true,
    });
  });

  it('accepts the pinned version, and an engine that is not managed', async () => {
    const version = stubInfo();
    for (const [pinVersion, managed] of [
      [version, true],
      ['9.9.9', false],
    ] as const) {
      const engine = createEngine(
        fakePlatform(
          () => ({ state: 'idle', pinVersion, managed }),
          Promise.resolve(ready),
        ),
        () => 'en',
      );
      await flushPromises();
      await flushPromises();

      expect(engine.setup.value).toEqual({ kind: 'none' });
    }
  });
});

describe('the setup screen', () => {
  function mountScreen(view: Engine['setup']['value']) {
    const i18n = createAppI18n();
    applyLocale(i18n, 'en');
    const engine = {
      setup: shallowRef(view),
      retry: vi.fn(() => Promise.resolve()),
      repair: vi.fn(() => Promise.resolve()),
    };
    const wrapper = mount(EngineSetup, {
      global: {
        plugins: [i18n],
        provide: { [engineKey as symbol]: engine },
      },
    });
    return { wrapper, engine };
  }

  it('says the first start needs the internet and marks the current step in words', () => {
    const { wrapper } = mountScreen({ kind: 'installing', step: 'python' });

    expect(wrapper.text()).toContain(en.engineSetup.internetNotice);
    const items = wrapper.findAll('li').map((item) => item.text());
    expect(items).toEqual([
      `${en.engineSetup.steps.connection}: ${en.engineSetup.status.done}`,
      `${en.engineSetup.steps.python}: ${en.engineSetup.status.current}`,
      `${en.engineSetup.steps.engine}: ${en.engineSetup.status.waiting}`,
      `${en.engineSetup.steps.verify}: ${en.engineSetup.status.waiting}`,
    ]);
  });

  it.each([
    ['offline', en.engineSetup.failure.offline],
    ['check_failed', en.engineSetup.failure.checkFailed],
    ['would_not_start', en.engineSetup.failure.wouldNotStart],
  ] as const)('shows the message for %s', (failure, text) => {
    const { wrapper } = mountScreen({ kind: 'failed', failure, repair: false });

    expect(wrapper.text()).toContain(text);
    expect(wrapper.text()).not.toMatch(/\buv\b|\bian\b|IAD_|command/i);
  });

  it('offers Repair only where it applies, and Try again always', async () => {
    const without = mountScreen({
      kind: 'failed',
      failure: 'offline',
      repair: false,
    });
    const withRepair = mountScreen({
      kind: 'failed',
      failure: 'check_failed',
      repair: true,
    });

    const names = (wrapper: ReturnType<typeof mountScreen>['wrapper']) =>
      wrapper.findAll('button').map((button) => button.text());
    expect(names(without.wrapper)).toEqual([en.common.tryAgain]);
    expect(names(withRepair.wrapper)).toEqual([
      en.common.tryAgain,
      en.engineSetup.repair,
    ]);
    await withRepair.wrapper.findAll('button')[1]!.trigger('click');
    expect(withRepair.engine.repair).toHaveBeenCalledOnce();
    await withRepair.wrapper.findAll('button')[0]!.trigger('click');
    expect(withRepair.engine.retry).toHaveBeenCalledOnce();
  });
});
