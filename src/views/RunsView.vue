<script setup lang="ts">
/* global HTMLInputElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { runIdentitySource } from '../api/identitySource.ts';
import type { ResolvedName } from '../api/terms.ts';
import { pageSize, usePagedList } from '../api/useScreenData.ts';
import EmptyMessage from '../components/EmptyMessage.vue';
import OutcomePill from '../components/OutcomePill.vue';
import ScreenState from '../components/ScreenState.vue';
import StrategyName from '../components/StrategyName.vue';
import TickerButton from '../components/TickerButton.vue';
import HeaderPanel from '../components/HeaderPanel.vue';
import IconButton from '../components/IconButton.vue';
import SortButton from '../components/SortButton.vue';
import TableScroll from '../components/TableScroll.vue';
import { formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';
import {
  directionOf,
  nextSort,
  sortItems,
  type TableSort,
} from './tableSort.ts';
import {
  compareLocation,
  filtersFromQuery,
  filtersToQuery,
  runFromRunsLocation,
} from './navigation.ts';

const { t, locale } = useMessages();
const engine = useEngine();

const route = useRoute();
const router = useRouter();

// What the fields hold, and the filters they have applied to the list. The
// applied filters are kept in the route query (D157), so a run opened from the
// list can send the reader back to the same filters.
const initial = filtersFromQuery(route.query);
const tickerText = ref(initial.ticker);
const ticker = ref(initial.ticker);
const method = ref(initial.method);
const outcome = ref(initial.outcome);

function applyTicker(): void {
  ticker.value = tickerText.value.trim();
}

const appliedFilters = computed(() => ({
  ticker: ticker.value,
  method: method.value,
  outcome: outcome.value,
}));

// Applying a filter writes it to the query; a query written by a link (the
// Saved runs navigation item, a breadcrumb) sets the filters. The route is
// shared and changes before this screen goes away, so only this screen's own
// route counts.
watch(appliedFilters, (filters) => {
  if (route.name !== 'runs') return;
  void router.replace({ name: 'runs', query: filtersToQuery(filters) });
});
watch(
  () => route.query,
  (query) => {
    if (route.name !== 'runs') return;
    const filters = filtersFromQuery(query);
    tickerText.value = filters.ticker;
    ticker.value = filters.ticker;
    method.value = filters.method;
    outcome.value = filters.outcome;
  },
);

function clearFilters(): void {
  tickerText.value = '';
  ticker.value = '';
  method.value = '';
  outcome.value = '';
}

const filtered = computed(
  () => ticker.value !== '' || method.value !== '' || outcome.value !== '',
);

const filtersId = useId();
const filtering = ref(false);
const filterButton = ref<{ focus: () => void } | null>(null);
const tickerInput = ref<HTMLInputElement | null>(null);

async function toggleFilters(): Promise<void> {
  if (filtering.value) return closeFilters('escape');
  filtering.value = true;
  await nextTick();
  tickerInput.value?.focus();
}

// A ticker typed but not yet entered is applied, as leaving the field does.
// After a press elsewhere, focus stays where the press put it.
function closeFilters(by: 'escape' | 'outside'): void {
  applyTicker();
  filtering.value = false;
  if (by === 'escape') filterButton.value?.focus();
}

// The strategy options in declared order, the outcome options in served order.
const strategies = ref<{ method: string; name: ResolvedName }[]>([]);
const outcomes = ref<{ code: string; name: ResolvedName }[]>([]);

async function loadOptions(): Promise<void> {
  strategies.value = await engine.terms.strategies();
  const codes = await engine.terms.codeSetValues('RunOutcome');
  outcomes.value = await Promise.all(
    codes.map(async (code) => ({
      code,
      name: await engine.terms.term('RunOutcome', code),
    })),
  );
}

const list = usePagedList(
  async (client, offset) => {
    if (offset === 0) await loadOptions();
    return (
      await client.get('/v1/runs', {
        query: {
          ticker: ticker.value === '' ? undefined : ticker.value,
          method_id: method.value === '' ? undefined : method.value,
          outcome: outcome.value === '' ? undefined : outcome.value,
          limit: pageSize,
          offset,
        },
      })
    ).data;
  },
  ['references', 'help', 'strategies'],
  [ticker, method, outcome],
);

// The list is read a page at a time and the engine has no order to ask for, so
// while a header orders the list the remaining pages are read too: the order
// is then the whole list's, never the first pages'.
type SortKey = 'completed' | 'ticker' | 'strategy' | 'outcome' | 'savedBy';
const columns = [
  { key: 'completed', label: 'runs.columns.completed' },
  { key: 'ticker', label: 'runs.columns.ticker' },
  { key: 'strategy', label: 'runs.columns.strategy' },
  { key: 'outcome', label: 'runs.columns.outcome' },
  { key: 'savedBy', label: 'runs.columns.savedBy' },
] as const;
const sort = ref<TableSort<SortKey> | null>(null);
const collator = computed(() => new Intl.Collator(locale.value));

const rows = computed(() =>
  list.state.value.kind === 'ready'
    ? sortItems(
        list.state.value.data.items,
        sort.value,
        (run, key) => {
          if (key === 'completed') return Date.parse(run.completed_at);
          if (key === 'ticker') return run.ticker;
          if (key === 'strategy') {
            const position = strategies.value.findIndex(
              (item) => item.method === run.method_id,
            );
            return position === -1 ? null : position;
          }
          if (key === 'outcome') {
            const position = outcomes.value.findIndex(
              (item) => item.code === run.outcome,
            );
            return position === -1 ? null : position;
          }
          return run.refresh_id === null ? 1 : 0;
        },
        collator.value.compare,
      )
    : [],
);

watch(
  [list.state, sort, list.loadingMore],
  () => {
    const current = list.state.value;
    if (
      sort.value !== null &&
      current.kind === 'ready' &&
      current.data.hasMore &&
      !list.loadingMore.value &&
      !list.moreError.value
    )
      void list.showMore();
  },
  { immediate: true },
);

// The trail's label for this screen (D382); it has no screen above it.
registerScreen({ label: () => t('nav.runs'), parents: () => [] });
</script>

<template>
  <div class="header-anchor">
    <div class="heading-row">
      <h1>{{ t('nav.runs') }}</h1>
      <IconButton
        ref="filterButton"
        type="button"
        icon="filter"
        :class="{ highlighted: filtered }"
        :label="
          filtered ? t('runs.filters.openActive') : t('runs.filters.open')
        "
        :aria-expanded="filtering ? 'true' : 'false'"
        :aria-controls="filtersId"
        @click="toggleFilters()"
      />
    </div>
    <HeaderPanel
      :id="filtersId"
      :open="filtering"
      :title="t('runs.filters.title')"
      outside-closes
      @close="closeFilters"
    >
      <template #actions>
        <IconButton
          icon="clear"
          type="button"
          :label="t('runs.filters.clear')"
          @click="clearFilters"
        />
      </template>
      <form class="filters" @submit.prevent="applyTicker">
        <label>
          {{ t('runs.filters.ticker') }}
          <input
            ref="tickerInput"
            v-model="tickerText"
            type="text"
            autocomplete="off"
            @change="applyTicker"
          />
        </label>
        <label>
          {{ t('runs.filters.strategy') }}
          <select v-model="method">
            <option value="">{{ t('runs.filters.allStrategies') }}</option>
            <option
              v-for="item in strategies"
              :key="item.method"
              :value="item.method"
              :lang="item.name.lang ?? undefined"
              :data-term-id="item.name.termId ?? undefined"
            >
              {{ item.name.text }}
            </option>
          </select>
        </label>
        <label>
          {{ t('runs.filters.outcome') }}
          <select v-model="outcome">
            <option value="">{{ t('runs.filters.allOutcomes') }}</option>
            <option
              v-for="item in outcomes"
              :key="item.code"
              :value="item.code"
              :lang="item.name.lang ?? undefined"
              :data-term-id="item.name.termId ?? undefined"
            >
              {{ item.name.text }}
            </option>
          </select>
        </label>
      </form>
    </HeaderPanel>
  </div>
  <ScreenState
    v-if="list.state.value.kind !== 'ready'"
    :state="list.state.value"
    @retry="list.reload()"
  />
  <EmptyMessage v-else-if="list.state.value.data.items.length === 0">
    {{ filtered ? t('runs.emptyFiltered') : t('runs.empty') }}
  </EmptyMessage>
  <template v-else>
    <TableScroll>
      <table>
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              scope="col"
              :aria-sort="directionOf(sort, column.key) ?? undefined"
            >
              <SortButton
                :direction="directionOf(sort, column.key)"
                :column="t(column.label)"
                :label="t(column.label)"
                @sort="sort = nextSort(sort, column.key)"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="run in rows" :key="run.analysis_run_id">
            <th scope="row">
              <RouterLink
                :to="runFromRunsLocation(run.analysis_run_id, appliedFilters)"
                >{{ formatInstant(locale, run.completed_at) }}</RouterLink
              >
            </th>
            <td>
              <TickerButton
                :source="runIdentitySource(run.ticker, run.analysis_run_id)"
              />
            </td>
            <td><StrategyName :method-id="run.method_id" /></td>
            <td><OutcomePill :code="run.outcome" /></td>
            <td>
              <RouterLink
                v-if="run.refresh_id !== null"
                :to="compareLocation(run.refresh_id)"
                >{{ t('runs.savedBy.refresh') }}</RouterLink
              >
              <template v-else>{{ t('runs.savedBy.direct') }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </TableScroll>
    <ScreenState
      v-if="list.moreError.value"
      :state="{ kind: 'error', error: list.moreError.value }"
    />
    <button
      v-if="list.state.value.data.hasMore"
      type="button"
      :disabled="list.loadingMore.value"
      @click="list.showMore()"
    >
      {{ t('common.showMore') }}
    </button>
  </template>
</template>

<style scoped>
.filters {
  align-items: end;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}

.filters label {
  color: var(--color-text-secondary);
  display: flex;
  flex-direction: column;
  font-size: var(--font-size-small);
  gap: var(--space-1);
}
</style>
