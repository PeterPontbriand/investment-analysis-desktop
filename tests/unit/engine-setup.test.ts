import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createEngine,
  engineKey,
  suiteDownloadPage,
  type Engine,
} from '../../src/api/engine.ts';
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

const base = { pin_version: '0.2.0a14' };

describe('setup state parsing', () => {
  it('reads each state of the setup document', () => {
    expect(parseEngineSetup({ ...base, state: 'idle' })).toEqual({
      state: 'idle',
      pinVersion: '0.2.0a14',
    });
    expect(
      parseEngineSetup({
        ...base,
        state: 'failed',
        case: 'too_old',
        installed_version: '0.2.0a13',
      }),
    ).toEqual({
      state: 'failed',
      failure: 'too_old',
      installedVersion: '0.2.0a13',
      pinVersion: '0.2.0a14',
    });
    expect(
      parseEngineSetup({
        ...base,
        state: 'failed',
        case: 'not_installed',
        installed_version: null,
      }),
    ).toEqual({
      state: 'failed',
      failure: 'not_installed',
      installedVersion: null,
      pinVersion: '0.2.0a14',
    });
  });

  it('treats an unknown case as an engine that did not start', () => {
    expect(
      parseEngineSetup({ ...base, state: 'failed', case: 'x' }),
    ).toMatchObject({ failure: 'would_not_start', installedVersion: null });
    expect(parseEngineSetup({ state: 'idle', pin_version: '' })).toMatchObject({
      pinVersion: null,
    });
  });

  it('asks the shell through its commands', async () => {
    invoke.mockResolvedValue({ ...base, state: 'idle' });
    const platform = createTauriPlatform();

    await platform.engineSetup();
    await platform.retryEngine();
    await platform.openInstaller();

    expect(invoke.mock.calls.map((call) => call[0])).toEqual([
      'engine_setup',
      'engine_retry',
      'engine_open_installer',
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
  installerStarts = false,
) {
  return {
    engineConnection: () => connection,
    reconnectEngine: () => connection,
    engineStatus: () => Promise.resolve('running' as const),
    engineSetup: vi.fn(() => Promise.resolve(readSetup())),
    retryEngine: vi.fn(() => Promise.resolve()),
    openInstaller: vi.fn(() => Promise.resolve(installerStarts)),
    setWindowTitle: () => Promise.resolve(),
    onCloseRequested: () => {},
    closeWindow: () => Promise.resolve(),
    openExternal: vi.fn((url: string) => Promise.resolve(void url)),
  };
}

const notInstalled: SetupState = {
  state: 'failed',
  failure: 'not_installed',
  installedVersion: null,
  pinVersion: '0.2.0a14',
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
      () => notInstalled,
      new Promise((resolve) => (release = resolve)),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    );
    const engine = createEngine(platform, () => 'en');

    await vi.advanceTimersByTimeAsync(1600);
    expect(platform.engineSetup.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(engine.setup.value).toEqual({
      kind: 'failed',
      failure: 'not_installed',
      minimum: '0.2.0a14',
      installed: null,
    });

    release(ready);
    await vi.advanceTimersByTimeAsync(0);
    const callsAtReady = platform.engineSetup.mock.calls.length;
    await vi.advanceTimersByTimeAsync(3000);

    expect(engine.setup.value).toEqual({ kind: 'none' });
    expect(platform.engineSetup.mock.calls.length).toBe(callsAtReady);
    expect(engine.keepsRunning.value).toBe(true);
  });

  it('opens the download page only when the suite installer does not start', async () => {
    const missing = fakePlatform(() => notInstalled, new Promise(() => {}));
    await createEngine(missing, () => 'en').openInstaller();
    expect(missing.openInstaller).toHaveBeenCalledOnce();
    expect(missing.openExternal).toHaveBeenCalledWith(suiteDownloadPage);

    const started = fakePlatform(
      () => notInstalled,
      new Promise(() => {}),
      true,
    );
    await createEngine(started, () => 'en').openInstaller();
    expect(started.openInstaller).toHaveBeenCalledOnce();
    expect(started.openExternal).not.toHaveBeenCalled();
  });
});

describe('the setup screen', () => {
  function mountScreen(view: Engine['setup']['value']) {
    const i18n = createAppI18n();
    applyLocale(i18n, 'en');
    const engine = {
      setup: shallowRef(view),
      retry: vi.fn(() => Promise.resolve()),
      openInstaller: vi.fn(() => Promise.resolve()),
    };
    const wrapper = mount(EngineSetup, {
      global: {
        plugins: [i18n],
        provide: { [engineKey as symbol]: engine },
      },
    });
    return { wrapper, engine };
  }

  it.each([
    [
      'not_installed',
      null,
      en.engineSetup.heading.notInstalled,
      en.engineSetup.message.notInstalled,
    ],
    [
      'too_old',
      '0.2.0a13',
      en.engineSetup.heading.tooOld,
      en.engineSetup.message.tooOld
        .replace('{minimum}', '0.2.0a14')
        .replace('{installed}', '0.2.0a13'),
    ],
    [
      'too_old',
      null,
      en.engineSetup.heading.tooOld,
      en.engineSetup.message.tooOldUnknown.replace('{minimum}', '0.2.0a14'),
    ],
    [
      'would_not_start',
      null,
      en.engineSetup.heading.wouldNotStart,
      en.engineSetup.message.wouldNotStart,
    ],
  ] as const)(
    'shows the heading and message for %s (version found: %s)',
    (failure, installed, heading, text) => {
      const { wrapper } = mountScreen({
        kind: 'failed',
        failure,
        minimum: '0.2.0a14',
        installed,
      });

      expect(wrapper.find('h1').text()).toBe(heading);
      expect(wrapper.find('.message').text()).toBe(text);
      expect(wrapper.text()).not.toMatch(/\buv\b|\bian\b|IAD_|command/i);
    },
  );

  it('offers Open Suite Manager and Check again', async () => {
    const { wrapper, engine } = mountScreen({
      kind: 'failed',
      failure: 'not_installed',
      minimum: '0.2.0a14',
      installed: null,
    });

    const buttons = wrapper.findAll('button');
    expect(buttons.map((button) => button.text())).toEqual([
      en.engineSetup.openInstaller,
      en.engineSetup.checkAgain,
    ]);
    await buttons[0]!.trigger('click');
    expect(engine.openInstaller).toHaveBeenCalledOnce();
    await buttons[1]!.trigger('click');
    expect(engine.retry).toHaveBeenCalledOnce();
  });

  it('checks again by itself every 5 seconds while it shows', async () => {
    vi.useFakeTimers();
    const { wrapper, engine } = mountScreen({
      kind: 'failed',
      failure: 'too_old',
      minimum: '0.2.0a14',
      installed: '0.2.0a13',
    });

    await vi.advanceTimersByTimeAsync(4999);
    expect(engine.retry).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(engine.retry).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(5000);
    expect(engine.retry).toHaveBeenCalledTimes(2);

    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(10000);
    expect(engine.retry).toHaveBeenCalledTimes(2);
  });
});
