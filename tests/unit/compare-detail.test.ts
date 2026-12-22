import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.vue';
import { createEngine, engineKey } from '../../src/api/engine.ts';
import { createAppI18n } from '../../src/i18n/index.ts';
import { applyLocale } from '../../src/i18n/locale.ts';
import type { Platform } from '../../src/platform/index.ts';
import { createAppRouter } from '../../src/router.ts';
import {
  compareCrumbs,
  filtersFromQuery,
  filtersToQuery,
  runCrumbs,
  watchlistCrumbs,
} from '../../src/views/navigation.ts';
import {
  mixesDataDates,
  outcomeCountsOf,
} from '../../src/views/compareModel.ts';
import { coreComparison, coreRefreshId } from '../fixtures/api/compare.ts';
import { respond } from '../fixtures/api/server.ts';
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
  openInstaller: () => Promise.resolve(false),
  reconnectEngine: () => Promise.resolve({ state: 'not_found' as const }),
};

async function mountAt(
  path: string,
  edit: (url: URL, body: unknown) => unknown = (_url, body) => body,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const reply = respond(new URL(String(input)));
      return Promise.resolve(
        new Response(JSON.stringify(edit(new URL(String(input)), reply.body)), {
          status: reply.status,
          headers: { 'Content-Language': 'en' },
        }),
      );
    }),
  );
  const i18n = createAppI18n();
  applyLocale(i18n, 'en');
  const router = createAppRouter();
  await router.push(path);
  await router.isReady();
  const engine = createEngine(host, () => i18n.global.locale.value);
  const wrapper = mount(App, {
    global: {
      plugins: [i18n, router],
      provide: { [engineKey as symbol]: engine },
    },
  });
  await flushPromises();
  return wrapper;
}

afterEach(() => vi.unstubAllGlobals());

const labels = {
  runs: en.nav.runs,
  refreshes: en.nav.refreshes,
  refreshComparison: en.compare.refreshComparison,
};
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

describe('breadcrumbs', () => {
  it('lists only Refreshes above the comparison, as a link', () => {
    expect(compareCrumbs(en.nav.refreshes)).toEqual([
      { label: en.nav.refreshes, to: { name: 'refreshes' } },
    ]);
  });

  it('lists only Watchlists above a watchlist, as a link', () => {
    expect(watchlistCrumbs(en.nav.watchlists)).toEqual([
      { label: en.nav.watchlists, to: { name: 'watchlists' } },
    ]);
  });

  it('starts at Saved runs, with its filters, for a run opened from the list', () => {
    const crumbs = runCrumbs(labels, {
      fromRuns: true,
      // Even a run saved by a refresh keeps the route it was opened from.
      refreshId: coreRefreshId,
      query: { from: 'runs', ticker: 'KO', method: 'graham_number' },
    });
    expect(crumbs).toEqual([
      {
        label: en.nav.runs,
        to: { name: 'runs', query: { ticker: 'KO', method: 'graham_number' } },
      },
    ]);
  });

  it('goes through the refresh comparison for a run opened from a comparison', () => {
    expect(
      runCrumbs(labels, {
        fromRuns: false,
        refreshId: coreRefreshId,
        query: {},
      }),
    ).toEqual([
      { label: en.nav.refreshes, to: { name: 'refreshes' } },
      {
        label: en.compare.refreshComparison,
        to: { name: 'refresh', params: { refreshId: coreRefreshId } },
      },
    ]);
  });

  it('starts at Saved runs for a run saved by a direct analysis', () => {
    expect(
      runCrumbs(labels, { fromRuns: false, refreshId: null, query: {} }),
    ).toEqual([{ label: en.nav.runs, to: { name: 'runs', query: {} } }]);
  });

  it('carries only the filters that are set in the query', () => {
    const filters = filtersFromQuery({
      ticker: ['KO', 'X'],
      outcome: 'failed',
    });
    expect(filters).toEqual({ ticker: 'KO', method: '', outcome: 'failed' });
    expect(filtersToQuery(filters)).toEqual({
      ticker: 'KO',
      outcome: 'failed',
    });
  });
});

describe('comparison counts line', () => {
  it('counts the outcomes the document counts, in the engine order, and skips zeros', () => {
    expect(
      outcomeCountsOf(coreComparison, [
        'completed',
        'unavailable',
        'not_applicable',
        'failed',
      ]),
    ).toEqual([
      { code: 'completed', count: 3 },
      { code: 'unavailable', count: 1 },
      { code: 'not_applicable', count: 1 },
    ]);
  });

  it('shows each outcome as a pill with its count and no run count the pills already give', async () => {
    const wrapper = await mountAt(`/refreshes/${coreRefreshId}`);
    const items = wrapper
      .findAll('.counts li')
      .map((item) => squash(item.text()));
    expect(items).toEqual(['Completed 3', 'Unavailable 1', 'Not Applicable 1']);
    // Each outcome is a pill with its count inside (D176).
    expect(wrapper.findAll('.counts li .pill')).toHaveLength(3);
  });
});

describe('comparison note for runs from different days (D636)', () => {
  const withDates = (dates: (string | null)[]) => {
    let next = 0;
    return {
      ...coreComparison,
      rows: coreComparison.rows.map((row) => ({
        ...row,
        entries: row.entries.map((entry) =>
          entry.run === null
            ? entry
            : {
                ...entry,
                run: {
                  ...entry.run,
                  effective_as_of: dates[next++ % dates.length] ?? null,
                },
              },
        ),
      })),
    };
  };

  it('gives no note when the runs have no date, or one day', () => {
    expect(mixesDataDates(withDates([null]))).toBe(false);
    expect(
      mixesDataDates(
        withDates(['2026-12-20T10:00:00+00:00', '2026-12-20T22:30:00+00:00']),
      ),
    ).toBe(false);
    expect(mixesDataDates(withDates(['2026-12-20', '2026-12-20']))).toBe(false);
  });

  it('gives a note when the runs name more than one day, and skips a run with no date', () => {
    expect(
      mixesDataDates(
        withDates(['2026-12-20T23:59:00+00:00', null, '2026-12-21']),
      ),
    ).toBe(true);
  });

  it('shows the note above the counts only for such a comparison', async () => {
    const plain = await mountAt(`/refreshes/${coreRefreshId}`);
    expect(plain.find('.mixed-dates').exists()).toBe(false);
    const mixed = await mountAt(`/refreshes/${coreRefreshId}`, (url, body) =>
      url.pathname.endsWith('/compare')
        ? withDates(['2026-12-20', '2026-12-21'])
        : body,
    );
    expect(squash(mixed.find('.mixed-dates').text())).toBe(
      en.compare.mixedDates,
    );
  });
});

describe('run detail heading with no name', () => {
  it('drops the name when the run kept none', async () => {
    const wrapper = await mountAt('/runs/00000000-0000-4000-8000-000000000002');
    expect(wrapper.get('h1').text()).toBe(
      en.runDetail.titleNoName
        .replace('{ticker}', 'MSFT')
        .replace('{strategy}', 'Momentum'),
    );
  });
});

describe('run detail meta line', () => {
  const instant = (value: string) =>
    new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  const day = (value: string) =>
    new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(`${value}T00:00:00Z`));
  const parts = (text: string) => squash(text);

  it('shows the outcome, when it was saved, the as-of, the period end and a direct analysis', async () => {
    const wrapper = await mountAt('/runs/00000000-0000-4000-8000-000000000001');
    expect(
      wrapper.findAll('.meta li').map((item) => parts(item.text())),
    ).toEqual([
      'Completed',
      en.runDetail.saved.replace(
        '{date}',
        instant('2026-11-02T14:41:00+00:00'),
      ),
      en.runDetail.asOf
        .replace('{label}', en.runDetail.asOfLabel)
        .replace('{date}', day('2025-12-31')),
      `fiscal year-end ${day('2025-12-31')}`,
      en.runDetail.savedByDirect,
    ]);
    expect(wrapper.get('h1').text()).toBe(
      en.runDetail.title
        .replace('{name}', 'Microsoft Corp')
        .replace('{ticker}', 'MSFT')
        .replace('{strategy}', 'Graham Number'),
    );
  });

  it('links to the comparison for a run saved by a refresh, with no period end', async () => {
    const wrapper = await mountAt('/runs/00000000-0000-4000-8000-000000000003');
    const meta = wrapper.get('.meta');
    expect(meta.find('a').text()).toBe(en.runDetail.savedByRefresh);
    expect(parts(meta.text())).not.toContain('fiscal year-end');
  });

  // D293: the name comes from the overview, so it shows without the document.
  it('keeps the company name and drops the as-of when the document is unavailable', async () => {
    const wrapper = await mountAt('/runs/00000000-0000-4000-8000-000000000004');
    expect(wrapper.get('h1').text()).toBe(
      en.runDetail.title
        .replace('{name}', 'Old Industries')
        .replace('{ticker}', 'OLD')
        .replace('{strategy}', 'retired_method'),
    );
    expect(wrapper.get('.meta').text()).not.toContain(
      en.runDetail.asOf
        .replace('{label}', en.runDetail.asOfLabel)
        .replace('{date}', ''),
    );
  });
});
