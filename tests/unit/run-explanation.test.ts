import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEngine, engineKey } from '../../src/api/engine.ts';
import RunExplanation from '../../src/components/RunExplanation.vue';
import { closePanel } from '../../src/composables/useDetailsPanel.ts';
import { createAppI18n } from '../../src/i18n/index.ts';
import { applyLocale } from '../../src/i18n/locale.ts';
import { type Platform } from '../../src/platform/index.ts';
import { explanationParts } from '../fixtures/api/compare.ts';
import { respond } from '../fixtures/api/server.ts';
import type { components } from '../../src/api/schema.ts';
import en from '../../src/locales/en.json';

const host: Platform = {
  engineConnection: () =>
    Promise.resolve({
      state: 'ready',
      baseUrl: 'http://127.0.0.1:1',
      token: 't',
      keepsRunning: false,
    }),
  engineStatus: () => Promise.resolve('running'),
  setWindowTitle: () => Promise.resolve(),
  onCloseRequested: () => {},
  closeWindow: () => Promise.resolve(),
  openExternal: () => Promise.resolve(),
  engineSetup: () =>
    Promise.resolve({
      state: 'idle' as const,
      pinVersion: null,
    }),
  retryEngine: () => Promise.resolve(),
  repairEngine: () => Promise.resolve(),
  updateEngineNow: () => Promise.resolve(),
  reconnectEngine: () => Promise.resolve({ state: 'not_found' as const }),
};

async function show(
  explanation: components['schemas']['ExplanationPart'] | null,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const reply = respond(new URL(String(input)));
      return Promise.resolve(
        new Response(JSON.stringify(reply.body), {
          status: reply.status,
          headers: { 'Content-Language': 'en' },
        }),
      );
    }),
  );
  const i18n = createAppI18n();
  applyLocale(i18n, 'en');
  const wrapper = mount(RunExplanation, {
    props: { explanation, lang: 'en' },
    attachTo: document.body,
    global: {
      plugins: [i18n],
      provide: { [engineKey as symbol]: createEngine(host, () => 'en') },
    },
  });
  await flushPromises();
  return wrapper;
}

const labels = [
  en.runDetail.explanation.needs,
  en.runDetail.explanation.found,
  en.runDetail.explanation.whyNoNumber,
  en.runDetail.explanation.youCan,
];

afterEach(() => {
  closePanel({ returnFocus: false });
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('run explanation', () => {
  it('shows nothing for a run with no explanation', async () => {
    const wrapper = await show(null);
    expect(wrapper.find('section').exists()).toBe(false);
    expect(wrapper.text()).toBe('');
  });

  it('shows the four parts in order, in the words the engine served', async () => {
    const wrapper = await show(explanationParts);
    expect(wrapper.findAll('dt').map((dt) => dt.text())).toEqual(labels);
    expect(wrapper.findAll('dd').map((dd) => dd.text())).toEqual([
      explanationParts.needs,
      explanationParts.found,
      explanationParts.why_no_number,
      explanationParts.you_can,
    ]);
    expect(wrapper.get('dd').attributes('lang')).toBe('en');
  });

  it('leaves out a null part with its label', async () => {
    const wrapper = await show({ ...explanationParts, you_can: null });
    expect(wrapper.findAll('dt').map((dt) => dt.text())).toEqual(
      labels.slice(0, 3),
    );
    expect(wrapper.text()).not.toContain(en.runDetail.explanation.youCan);
  });

  it('names the term the explanation carries on its heading', async () => {
    const wrapper = await show({
      ...explanationParts,
      term: 'unavailable-by-design',
    });
    const heading = wrapper.get('h2');
    expect(heading.text()).toContain(en.runDetail.explanation.heading);
    // A trigger shows only for a term the help index lists, so a button here
    // means the id came from the explanation.
    expect(heading.findAll('button')).toHaveLength(1);
  });
});
