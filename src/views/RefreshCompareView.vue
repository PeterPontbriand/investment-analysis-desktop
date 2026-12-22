<script setup lang="ts">
import { computed, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import {
  comparisonRowSource,
  type IdentitySource,
} from '../api/identitySource.ts';
import { useScreenData } from '../api/useScreenData.ts';
import CompareRunCells from '../components/CompareRunCells.vue';
import NoticeGroup from '../components/NoticeGroup.vue';
import RefreshNowButton from '../components/RefreshNowButton.vue';
import RefreshNowNote from '../components/RefreshNowNote.vue';
import SecIdentityNotice from '../components/SecIdentityNotice.vue';
import ScreenState from '../components/ScreenState.vue';
import StrategyName from '../components/StrategyName.vue';
import TermTrigger from '../components/TermTrigger.vue';
import TickerButton from '../components/TickerButton.vue';
import TableScroll from '../components/TableScroll.vue';
import OutcomePill from '../components/OutcomePill.vue';
import RefreshFacts from '../components/RefreshFacts.vue';
import SortButton from '../components/SortButton.vue';
import { useRefreshStart } from '../composables/useRefreshStart.ts';
import { useRouteParam } from '../composables/useRouteParam.ts';
import { formatCompletion, formatCount } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';
import {
  compareDataTerms,
  groupsOf,
  mixesDataDates,
  outcomeCountsOf,
  sameSortKey,
  sortedRows,
  type CompareDocument,
  type CompareRow,
  type SortKey,
  type SortState,
} from './compareModel.ts';
import { directionOf as directionIn, nextSort } from './tableSort.ts';
import { compareCrumbs, progressLocation } from './navigation.ts';
import { sharedTicker } from './refreshModel.ts';
import { entriesWithoutRun, shownEndState } from './overviewModel.ts';
import DataTermsLine from '../components/DataTermsLine.vue';

const { t, plural, locale } = useMessages();
const engine = useEngine();
const refreshId = useRouteParam('refresh', 'refreshId');
const refreshStart = useRefreshStart();
// The follower knows this refresh is still running (D252).
const stillRunning = computed(
  () => engine.follower.runningId.value === refreshId.value,
);

const { state, reload } = useScreenData(
  async (client) => {
    const [result, outcomes] = await Promise.all([
      client.get('/v1/refreshes/{refresh_id}/compare', {
        path: { refresh_id: refreshId.value },
      }),
      engine.terms.codeSetValues('RunOutcome'),
    ]);
    const only = oneTickerRow(result.data);
    return {
      document: result.data,
      lang: result.contentLanguage,
      outcomes,
      // The name the ticker's first saved run kept (D299); the ticker alone
      // when no run kept one or the run cannot be read.
      name: only === null ? null : await nameOfRow(only),
    };
  },
  ['references', 'help', 'strategies'],
  [refreshId],
);

const loaded = computed(() =>
  state.value.kind === 'ready' ? state.value.data : null,
);

// The comparison's one row, when it is of entries that belong to no watchlist
// and share one ticker: the ticker names the comparison (D274, D299).
function oneTickerRow(document: CompareDocument): CompareRow | null {
  if (document.watchlist_name !== null) return null;
  const ticker = sharedTicker(document.rows.map((row) => row.ticker));
  return ticker === null
    ? null
    : (document.rows.find((row) => row.ticker === ticker) ?? null);
}

async function nameOfRow(row: CompareRow): Promise<string | null> {
  const source = comparisonRowSource(row);
  if (source.kind !== 'runIdentity') return null;
  return engine.identities
    .runIdentity(source.runId)
    .then((identity) => identity.instrument_name)
    .catch(() => null);
}

// The ticker that names the comparison, with where its details come from.
const named = computed<{ source: IdentitySource; name: string | null } | null>(
  () => {
    if (loaded.value === null) return null;
    const row = oneTickerRow(loaded.value.document);
    return row === null
      ? null
      : { source: comparisonRowSource(row), name: loaded.value.name };
  },
);

const watchlistName = computed(() =>
  loaded.value === null
    ? ''
    : (loaded.value.document.watchlist_name ?? t('refreshes.adHoc')),
);

const time = computed(() =>
  loaded.value === null
    ? ''
    : (formatCompletion(
        locale.value,
        loaded.value.document.first_completed_at,
        loaded.value.document.last_completed_at,
        loaded.value.document.started_at,
      ) ?? t('refreshes.noTime')),
);

const dataTerms = computed(() =>
  loaded.value === null
    ? { classes: [], providers: [] }
    : compareDataTerms(loaded.value.document),
);

const mixedDates = computed(
  () => loaded.value !== null && mixesDataDates(loaded.value.document),
);

const crumbs = compareCrumbs(t('nav.refreshes'));

const groups = computed(() =>
  loaded.value === null ? [] : groupsOf(loaded.value.document),
);

const counts = computed(() =>
  loaded.value === null
    ? []
    : outcomeCountsOf(loaded.value.document, loaded.value.outcomes),
);

// The pills already add up to the runs, so the run count is shown only when
// they do not (SCREEN_LAYOUT: a summary never says a fact twice).
const pillsCoverRuns = computed(
  () =>
    loaded.value !== null &&
    counts.value.reduce((sum, item) => sum + item.count, 0) ===
      loaded.value.document.run_count,
);

// How the refresh ended and its entries that saved no run, when its record
// says more than its runs (D571).
const recordSaysMore = computed(() => {
  if (loaded.value === null) return false;
  const document = loaded.value.document;
  const { unexpected, notStarted } = entriesWithoutRun(document);
  return shownEndState(document) !== null || unexpected + notStarted > 0;
});

// The rows are ordered by one header at a time; none is the engine's order.
const sort = ref<SortState | null>(null);
const collator = computed(() => new Intl.Collator(locale.value));

const rows = computed(() =>
  loaded.value === null
    ? []
    : sortedRows(
        loaded.value.document.rows,
        sort.value,
        loaded.value.outcomes,
        collator.value.compare,
      ),
);

function directionOf(key: SortKey) {
  return directionIn(sort.value, key, sameSortKey);
}

function sortBy(key: SortKey) {
  sort.value = nextSort(sort.value, key, sameSortKey);
}

// The trail's label is the screen's fixed name (D382).
registerScreen({
  label: () => t('compare.refreshComparison'),
  parents: () => crumbs,
});
</script>

<template>
  <ScreenState v-if="state.kind !== 'ready'" :state="state" @retry="reload()" />
  <template v-else>
    <div class="heading-row">
      <h1>
        <i18n-t keypath="compare.heading" scope="global" tag="span">
          <template #watchlist>
            <template v-if="named !== null">
              <i18n-t
                v-if="named.name !== null"
                keypath="tickerDetails.nameAndTicker"
                scope="global"
                tag="span"
              >
                <template #name>{{ named.name }}</template>
                <template #ticker
                  ><TickerButton :source="named.source" name-shown
                /></template>
              </i18n-t>
              <TickerButton v-else :source="named.source" />
            </template>
            <template v-else>{{ watchlistName }}</template>
          </template>
          <template #time>{{ time }}</template>
        </i18n-t>
      </h1>
      <RefreshNowButton
        v-if="state.data.document.watchlist_id !== null"
        :refresh="refreshStart"
        :watchlist-id="state.data.document.watchlist_id"
      />
    </div>
    <DataTermsLine
      :classes="dataTerms.classes"
      :sources="dataTerms.providers"
    />
    <RefreshNowNote
      v-if="state.data.document.watchlist_id !== null"
      :refresh="refreshStart"
    />
    <SecIdentityNotice v-if="state.data.document.watchlist_id !== null" />
    <NoticeGroup v-if="stillRunning">
      <p>
        {{ t('refresh.stillRunning') }}
        <RouterLink :to="progressLocation(refreshId)">{{
          t('refresh.showProgress')
        }}</RouterLink>
      </p>
    </NoticeGroup>
    <p v-if="mixedDates" class="mixed-dates">{{ t('compare.mixedDates') }}</p>
    <ul v-if="!pillsCoverRuns || counts.length > 0" class="counts">
      <li v-if="!pillsCoverRuns">
        {{
          plural('compare.runCount', state.data.document.run_count, {
            runs: formatCount(locale, state.data.document.run_count),
          })
        }}
      </li>
      <li v-for="item in counts" :key="item.code">
        <OutcomePill :code="item.code" :count="item.count" />
      </li>
    </ul>
    <RefreshFacts
      v-if="recordSaysMore"
      class="record-facts"
      :refresh="state.data.document"
      :outcome-order="[]"
      record-only
    />
    <TableScroll sticky="thead .ticker">
      <table class="compare">
        <thead>
          <tr>
            <th
              class="ticker"
              rowspan="2"
              scope="col"
              :aria-sort="directionOf({ kind: 'ticker' }) ?? undefined"
            >
              <SortButton
                :direction="directionOf({ kind: 'ticker' })"
                :column="t('compare.columns.ticker')"
                :label="t('compare.columns.ticker')"
                @sort="sortBy({ kind: 'ticker' })"
              />
            </th>
            <th
              v-for="group in groups"
              :key="group.index"
              class="group-start"
              :colspan="group.span"
              scope="colgroup"
            >
              <StrategyName :method-id="group.methodId" />
            </th>
          </tr>
          <tr>
            <template v-for="group in groups" :key="group.index">
              <th v-if="group.columns.length === 0" class="group-start"></th>
              <th
                v-for="(column, position) in group.columns"
                :key="column.key"
                :class="{
                  'group-start': position === 0,
                  num: column.numeric,
                }"
                scope="col"
                :aria-sort="
                  directionOf({
                    kind: 'column',
                    group: group.index,
                    key: column.key,
                  }) ?? undefined
                "
              >
                <TermTrigger :term-id="column.term" :name="column.label"
                  ><span
                    :data-term-id="column.term"
                    :lang="state.data.lang ?? undefined"
                    >{{ column.label }}</span
                  ></TermTrigger
                ><SortButton
                  :direction="
                    directionOf({
                      kind: 'column',
                      group: group.index,
                      key: column.key,
                    })
                  "
                  :column="column.label"
                  @sort="
                    sortBy({
                      kind: 'column',
                      group: group.index,
                      key: column.key,
                    })
                  "
                />
              </th>
              <th
                v-if="group.outcomeColumn"
                scope="col"
                :aria-sort="
                  directionOf({ kind: 'outcome', group: group.index }) ??
                  undefined
                "
              >
                <SortButton
                  :direction="
                    directionOf({ kind: 'outcome', group: group.index })
                  "
                  :column="t('compare.columns.outcome')"
                  :label="t('compare.columns.outcome')"
                  @sort="sortBy({ kind: 'outcome', group: group.index })"
                />
              </th>
            </template>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.ticker">
            <th class="ticker" scope="row">
              <TickerButton :source="comparisonRowSource(row)" />
            </th>
            <template v-for="group in groups" :key="group.index">
              <CompareRunCells
                :run="row.entries[group.index]?.run ?? null"
                :group="group"
                :lang="state.data.lang"
              />
            </template>
          </tr>
        </tbody>
      </table>
    </TableScroll>
  </template>
</template>

<style scoped>
/* The record's facts sit with the outcome counts above the table. */
.record-facts {
  margin: 0 0 var(--space-3);
}

.counts {
  color: var(--color-text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  list-style: none;
  margin: 0 0 var(--space-3);
  padding: 0;
}

.compare .ticker {
  background: var(--color-panel);
  border-inline-end: var(--border-width) solid var(--color-border);
  inset-inline-start: 0;
  position: sticky;
  z-index: 1;
}

.compare tbody .ticker {
  font-weight: var(--font-weight-medium);
}

.group-start {
  border-inline-start: var(--border-width) solid var(--color-border);
}
</style>
