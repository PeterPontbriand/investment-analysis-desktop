import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEngine, engineKey, type Engine } from '../../src/api/engine.ts';
import EngineSetup from '../../src/components/EngineSetup.vue';
import { createAppI18n } from '../../src/i18n/index.ts';
import { applyLocale } from '../../src/i18n/locale.ts';
import type { EngineSetup as SetupState } from '../../src/platform/index.ts';
import { shallowRef } from 'vue';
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

const base = { pin_version: '0.1.0' };

describe('setup state parsing', () => {
  it('reads each state of the setup document', () => {
    expect(parseEngineSetup({ ...base, state: 'idle' })).toEqual({
      state: 'idle',
      pinVersion: '0.1.0',
    });
    expect(
      parseEngineSetup({ ...base, state: 'installing', step: 'python' }),
    ).toEqual({
      state: 'installing',
      step: 'python',
      pinVersion: '0.1.0',
    });
    expect(
      parseEngineSetup({
        ...base,
        state: 'failed',
        case: 'check_failed',
        repair: true,
      }),
    ).toEqual({
      state: 'failed',
      failure: 'check_failed',
      repair: true,
      pinVersion: '0.1.0',
    });
    expect(parseEngineSetup({ ...base, state: 'waiting' })).toEqual({
      state: 'waiting',
      pinVersion: '0.1.0',
    });
  });

  it('treats an unknown step or case with care', () => {
    expect(
      parseEngineSetup({ ...base, state: 'installing', step: 'x' }),
    ).toMatchObject({ step: 'connection' });
    expect(
      parseEngineSetup({ ...base, state: 'failed', case: 'x' }),
    ).toMatchObject({ failure: 'would_not_start', repair: false });
    expect(parseEngineSetup({ state: 'idle', pin_version: '' })).toMatchObject({
      pinVersion: null,
    });
  });

  it('asks the shell through its commands', async () => {
    invoke.mockResolvedValue({ ...base, state: 'idle' });
    const platform = createTauriPlatform();

    await platform.engineSetup();
    await platform.retryEngine();
    await platform.repairEngine();
    await platform.updateEngineNow();

    expect(invoke.mock.calls.map((call) => call[0])).toEqual([
      'engine_setup',
      'engine_retry',
      'engine_repair',
      'engine_update_now',
    ]);
  });

  it('reads a renewed connection from the shell', async () => {
    invoke.mockResolvedValue({
      state: 'ready',
      base_url: 'http://127.0.0.1:4000',
      token: 'new',
      keeps_running: true,
    });

    const connection = await createTauriPlatform().reconnectEngine();

    expect(invoke).toHaveBeenCalledWith('engine_reconnect');
    expect(connection).toEqual({
      state: 'ready',
      baseUrl: 'http://127.0.0.1:4000',
      token: 'new',
      keepsRunning: true,
    });
  });
});

type FakeConnection =
  | { state: 'ready'; baseUrl: string; token: string; keepsRunning: boolean }
  | { state: 'not_found' };

function fakePlatform(
  readSetup: () => SetupState,
  connection: Promise<FakeConnection>,
) {
  return {
    engineConnection: () => connection,
    reconnectEngine: () => connection,
    updateEngineNow: vi.fn(() => Promise.resolve()),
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
};
const ready = {
  state: 'ready' as const,
  baseUrl: 'http://x',
  token: 't',
  keepsRunning: true,
};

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
    expect(platform.engineSetup.mock.calls.length).toBe(callsAtReady);
    expect(engine.keepsRunning.value).toBe(true);
  });

  it('shows an update that waits for a refresh, and passes Update now to the shell', async () => {
    vi.useFakeTimers();
    const platform = fakePlatform(
      () => ({ state: 'waiting', pinVersion: '0.1.0' }),
      new Promise(() => {}),
    );
    const engine = createEngine(platform, () => 'en');

    await vi.advanceTimersByTimeAsync(600);
    expect(engine.setup.value).toEqual({ kind: 'waiting' });

    await engine.updateNow();
    expect(platform.updateEngineNow).toHaveBeenCalledOnce();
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
      updateNow: vi.fn(() => Promise.resolve()),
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

  it('says that an update waits for the refresh, and offers Update now', async () => {
    const { wrapper, engine } = mountScreen({ kind: 'waiting' });

    expect(wrapper.find('h1').text()).toBe(en.engineSetup.waitingHeading);
    expect(wrapper.text()).toContain(en.engineSetup.waitingMessage);
    const buttons = wrapper.findAll('button');
    expect(buttons.map((button) => button.text())).toEqual([
      en.engineSetup.updateNow,
    ]);
    await buttons[0]!.trigger('click');
    expect(engine.updateNow).toHaveBeenCalledOnce();
  });
});
