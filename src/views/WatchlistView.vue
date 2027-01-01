<script setup lang="ts">
/* global HTMLElement -- DOM types; src/ configures no browser globals */
import PanelSection from '../components/PanelSection.vue';
import { computed, nextTick, ref, useId, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError, type UnreadableEntry } from '../api/client.ts';
import { useEngine } from '../api/engine.ts';
import { useScreenData } from '../api/useScreenData.ts';
import { readWatchlist, readWatchlists } from '../api/watchlists.ts';
import { updateMaxAgeSeconds } from '../api/prices.ts';
import { failureView } from '../api/engineState.ts';
import { watchlistCrumbs } from './navigation.ts';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import ActionFailure from '../components/ActionFailure.vue';
import DataTermsLine from '../components/DataTermsLine.vue';
import PriceCell from '../components/PriceCell.vue';
import EntryWarningLines from '../components/EntryWarningLines.vue';
import HeaderPanel from '../components/HeaderPanel.vue';
import NameForm from '../components/NameForm.vue';
import IconButton from '../components/IconButton.vue';
import NoticeGroup from '../components/NoticeGroup.vue';
import WatchlistDetails from '../components/WatchlistDetails.vue';
import {
  isPanelOpenFor,
  panelId,
  togglePanel,
} from '../composables/useDetailsPanel.ts';
import RefreshNowButton from '../components/RefreshNowButton.vue';
import RefreshNowNote from '../components/RefreshNowNote.vue';
import RefreshesTable from '../components/RefreshesTable.vue';
import SchedulePanel from '../components/SchedulePanel.vue';
import SortButton from '../components/SortButton.vue';
import RemoveEntryButton from '../components/RemoveEntryButton.vue';
import RemoveEntryDialog from '../components/RemoveEntryDialog.vue';
import EmptyMessage from '../components/EmptyMessage.vue';
import ScreenState from '../components/ScreenState.vue';
import SecIdentityNotice from '../components/SecIdentityNotice.vue';
import StrategyName from '../components/StrategyName.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { labelTerms } from '../api/labelTerms.ts';
import TickerButton from '../components/TickerButton.vue';
import TableScroll from '../components/TableScroll.vue';
import { useAction } from '../composables/useAction.ts';
import {
  mergeLicenseClasses,
  mergeProviderIds,
} from '../composables/dataTerms.ts';
import { useWatchlistPrices } from '../composables/useWatchlistPrices.ts';
import { useRefreshStart } from '../composables/useRefreshStart.ts';
import { takeEntryWarnings } from '../composables/useEntryWarnings.ts';
import {
  leaveNotice,
  takeNotice,
  type Notice,
} from '../composables/useNotice.ts';
import { currentProfileSource } from '../api/identitySource.ts';
import {
  formatDateOrInstant,
  formatInstant,
  formatInstantDate,
  formatInstantTime,
  formatList,
} from '../i18n/format.ts';
import {
  formatLocalTime,
  inWeekOrder,
  readSchedule,
  weekDayNames,
  type ScheduleDocument,
} from '../api/schedules.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';
import EntryOptions from '../selection/EntryOptions.vue';
import EntryOptionsButton from '../selection/EntryOptionsButton.vue';
import { useSelectionForms } from '../selection/useSelectionForms.ts';
import type { RemovableEntry, RemoveChoice } from './removeOptions.ts';
import {
  directionOf,
  nextSort,
  sortItems,
  type TableSort,
} from './tableSort.ts';

const detailsOwner = {};
const { t, plural, locale } = useMessages();
const route = useRoute();
const router = useRouter();
const engine = useEngine();
const watchlistId = computed(() => String(route.params.watchlistId));

// The entries are ordered by one header at a time; none is the stored order.
type SortKey = 'position' | 'ticker' | 'strategy' | 'asOf';
const sort = ref<TableSort<SortKey> | null>(null);
const collator = computed(() => new Intl.Collator(locale.value));

const { state, reload, replace } = useScreenData(
  (client) => readWatchlist(client, watchlistId.value),
  ['strategies'],
  [watchlistId],
);

// After a removal the engine answers only the watchlist's summary, so the
// screen reads the entries again, with no loading state in between. An entry
// that cannot be read shows its remedy, as when the screen opens (D234).
async function showLatest(): Promise<void> {
  try {
    replace(await readWatchlist(await engine.client(), watchlistId.value));
  } catch (error) {
    state.value = { kind: 'error', error };
  }
}

const crumbs = watchlistCrumbs(t('nav.watchlists'));
const refreshStart = useRefreshStart();
const heading = ref<HTMLElement | null>(null);
// What the last action did, from this screen or the one that sent the user
// here (D220, D231).
const status = ref<Notice | null>(takeNotice());
// The tickers the engine could not confirm when entries were added (D282).
const warnings = ref(takeEntryWarnings());

function focusHeading(): void {
  void nextTick(() => heading.value?.focus());
}

function isNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && error.reasonCode === 'watchlist_not_found'
  );
}

// The stored options of an entry, shown on request (D233).
const selectionForms = useSelectionForms();
const shownOptions = ref(new Set<number>());

function toggleOptions(index: number, methodId: string): void {
  if (shownOptions.value.has(index)) shownOptions.value.delete(index);
  else {
    shownOptions.value.add(index);
    void selectionForms.load(methodId);
  }
}

// Entry numbers change when entries are removed: show every entry closed.
watch(state, () => shownOptions.value.clear());

const unreadable = computed(
  () =>
    state.value.kind === 'error' &&
    state.value.error instanceof ApiError &&
    state.value.error.reasonCode === 'stored_selection_unreadable',
);

// Remove the entry an unreadable watchlist was refused for (D234).
const unreadableEntry = computed<UnreadableEntry | null>(() =>
  unreadable.value && state.value.kind === 'error'
    ? ((state.value.error as ApiError).unreadable ?? null)
    : null,
);
const removingUnreadable = ref<UnreadableEntry | null>(null);
const unreadableOpener = ref<HTMLElement | null>(null);
const removeUnreadable = useAction();

function openRemoveUnreadable(
  entry: UnreadableEntry,
  opener: HTMLElement,
): void {
  removeUnreadable.clear();
  removingUnreadable.value = entry;
  unreadableOpener.value = opener;
}

function closeRemoveUnreadable(): void {
  removingUnreadable.value = null;
  const failed = isNotFound(removeUnreadable.failure.value);
  removeUnreadable.clear();
  if (failed) void reload();
}

async function confirmRemoveUnreadable(): Promise<void> {
  const entry = removingUnreadable.value;
  if (entry === null) return;
  const result = await removeUnreadable.run((client) =>
    client.delete('/v1/watchlists/{watchlist_id}/entries/{entry_id}', {
      path: {
        watchlist_id: watchlistId.value,
        entry_id: entry.entry_id,
      },
    }),
  );
  if (result === null) return;
  if (!result.ok) {
    if (removingUnreadable.value === null) void reload();
    return;
  }
  removingUnreadable.value = null;
  const document = result.value.data;
  status.value =
    document.removed === 0
      ? { key: 'watchlist.removedNone' }
      : { key: 'watchlist.removed', count: document.removed };
  await showLatest();
  focusHeading();
}

// Rename (D221).
const renaming = ref(false);
const renameButton = ref<{ focus: () => void } | null>(null);
const rename = useAction();

const renameId = useId();
const scheduleId = useId();

// One header panel is open at a time.
function toggleRename(): void {
  if (renaming.value) return closeRename();
  scheduleOpen.value = false;
  rename.clear();
  renaming.value = true;
}

function closeRename(): void {
  renaming.value = false;
  const failed = isNotFound(rename.failure.value);
  rename.clear();
  void nextTick(() => renameButton.value?.focus());
  if (failed) void reload();
}

async function submitRename(name: string): Promise<void> {
  const result = await rename.run((client) =>
    client.patch('/v1/watchlists/{watchlist_id}', {
      path: { watchlist_id: watchlistId.value },
      body: { name },
    }),
  );
  if (!result?.ok) return;
  renaming.value = false;
  const renamed = result.value.data.watchlist;
  if (state.value.kind === 'ready')
    replace({ ...state.value.data, ...renamed });
  else void reload();
  focusHeading();
}

// Remove (D187, D219).
const removing = ref<RemovableEntry | null>(null);
const removeOpener = ref<HTMLElement | null>(null);
const remove = useAction();

function openRemove(entry: RemovableEntry, opener: HTMLElement): void {
  remove.clear();
  removing.value = entry;
  removeOpener.value = opener;
}

function closeRemove(): void {
  removing.value = null;
  const failed = isNotFound(remove.failure.value);
  remove.clear();
  if (failed) void reload();
}

let lastChoice: RemoveChoice = 'entry';

async function confirmRemove(choice: RemoveChoice): Promise<void> {
  lastChoice = choice;
  const entry = removing.value;
  if (entry === null) return;
  const result = await remove.run((client) => {
    const path = { watchlist_id: watchlistId.value };
    if (choice === 'ticker')
      return client.post('/v1/watchlists/{watchlist_id}/remove-tickers', {
        path,
        body: { tickers: [entry.ticker] },
      });
    if (choice === 'method')
      return client.post('/v1/watchlists/{watchlist_id}/remove-method', {
        path,
        body: { method_id: entry.selection.method_id },
      });
    return client.delete('/v1/watchlists/{watchlist_id}/entries/{entry_id}', {
      path: { ...path, entry_id: entry.entry_id },
    });
  });
  if (result === null) return;
  if (!result.ok) {
    // The dialog was closed before the engine answered: show what it holds.
    if (removing.value === null) void reload();
    return;
  }
  removing.value = null;
  const document = result.value.data;
  status.value =
    document.removed === 0
      ? { key: 'watchlist.removedNone' }
      : { key: 'watchlist.removed', count: document.removed };
  await showLatest();
  focusHeading();
}

// Delete (D186, D215).
const deleting = ref<{ name: string | null; entries: number | null } | null>(
  null,
);
const deleteOpener = ref<HTMLElement | null>(null);
const removeWatchlist = useAction();

async function openDelete(opener: HTMLElement): Promise<void> {
  removeWatchlist.clear();
  deleteOpener.value = opener;
  if (state.value.kind === 'ready') {
    deleting.value = {
      name: state.value.data.display_name,
      entries: state.value.data.entry_count,
    };
    return;
  }
  // The watchlist cannot be read: take its name from the list (D215).
  let name: string | null;
  try {
    const list = await readWatchlists(await engine.client());
    name =
      list.find((item) => item.watchlist_id === watchlistId.value)
        ?.display_name ?? null;
  } catch {
    name = null;
  }
  deleting.value = { name, entries: null };
}

function closeDelete(): void {
  deleting.value = null;
  const failed = isNotFound(removeWatchlist.failure.value);
  removeWatchlist.clear();
  if (failed) void reload();
}

async function confirmDelete(): Promise<void> {
  const target = deleting.value;
  if (target === null) return;
  const result = await removeWatchlist.run((client) =>
    client.delete('/v1/watchlists/{watchlist_id}', {
      path: { watchlist_id: watchlistId.value },
    }),
  );
  if (result === null) return;
  if (!result.ok) {
    if (deleting.value === null) void reload();
    return;
  }
  const name = result.value.data.watchlist?.display_name ?? target.name;
  leaveNotice(
    name === null
      ? { key: 'watchlists.deletedUnnamed' }
      : { key: 'watchlists.deleted', parameters: { name } },
  );
  deleting.value = null;
  await router.push({ name: 'watchlists' });
}

const sortColumns = [
  { key: 'position', label: 'watchlist.columns.position' },
  { key: 'ticker', label: 'watchlist.columns.ticker' },
  { key: 'strategy', label: 'watchlist.columns.strategy' },
] as const;

const sortedEntries = computed(() =>
  state.value.kind === 'ready'
    ? sortItems(
        state.value.data.entries,
        sort.value,
        (entry, key) =>
          key === 'position'
            ? entry.index
            : key === 'ticker'
              ? entry.ticker
              : key === 'strategy'
                ? entry.selection.method_id
                : (entry.selection.as_of ?? null),
        collator.value.compare,
      )
    : [],
);

const deleteTitle = computed(() =>
  deleting.value?.name
    ? t('watchlist.deleteTitle', { name: deleting.value.name })
    : t('watchlist.deleteTitleNoName'),
);

// Prices (D652 to D669). The column, the summary line and the button exist only
// when the engine lists the `prices` feature (D664). The prices are asked for
// when the screen opens and when the person presses "Update prices", never
// after an edit and never on a timer (D659).
const prices = useWatchlistPrices(() =>
  state.value.kind === 'ready' ? state.value.data.entries : [],
);
const pricesOn = computed(() => engine.info.supportsPrices.value === true);
void engine.info.load().catch(() => {});
let pricedFor: string | null = null;
// What screen readers hear once after "Update prices" ends.
const priceAnnouncement = ref('');

watch(
  [state, pricesOn],
  () => {
    if (state.value.kind !== 'ready' || !pricesOn.value) return;
    // A document of the watchlist the person just left is not asked for.
    if (state.value.data.watchlist_id !== watchlistId.value) return;
    if (pricedFor === watchlistId.value) return;
    pricedFor = watchlistId.value;
    void prices.load();
  },
  { immediate: true },
);

watch(watchlistId, () => {
  pricedFor = null;
  prices.reset();
  priceAnnouncement.value = '';
});

const shownPrices = computed(() =>
  [...prices.items.value.values()].filter((item) => item.outcome === 'ok'),
);
const priceClasses = computed(() =>
  mergeLicenseClasses(
    ...shownPrices.value.map((item) => item.license_classes.document),
  ),
);
const priceSources = computed(() =>
  mergeProviderIds(shownPrices.value.map((item) => item.provider_id)),
);

// "Current prices as of 10:42 PM.", with the date when a price is not from
// today (D662).
const priceSummary = computed(() => {
  const stamp = prices.stamp.value;
  if (stamp === null || prices.failure.value !== null) return null;
  const time = formatInstantTime(locale.value, stamp.instant);
  return stamp.withDate
    ? t('prices.summaryDated', {
        date: formatInstantDate(locale.value, stamp.instant),
        time,
      })
    : t('prices.summary', { time });
});

// The failure of a whole price request: the engine's own reason when it
// refused the request (a date later than today in UTC, for example).
const priceFailureText = computed<string | null>(() => {
  const error = prices.failure.value;
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  return error.reason ?? null;
});
const priceFailureRetries = computed(() => {
  const view = failureView(prices.failure.value);
  return view.kind === 'message' && view.retry;
});

async function updatePrices(): Promise<void> {
  if (prices.running.value) return;
  priceAnnouncement.value = '';
  await prices.load(updateMaxAgeSeconds, true);
  priceAnnouncement.value = priceSummary.value ?? '';
}

// The schedule of the watchlist (D540, D545). A sample workspace's schedule
// never runs (D541), so only the user's own workspace reads and shows one;
// while the kind of the workspace is unknown, nothing shows.
const ownWorkspace = computed(() => engine.workspace.active.value === 'user');
const inSample = computed(() => engine.workspace.active.value === 'sample');

async function isOwnWorkspace(): Promise<boolean> {
  if (engine.workspace.active.value === null)
    await engine.workspace.load().catch(() => {});
  return engine.workspace.active.value === 'user';
}

const schedule = useScreenData<ScheduleDocument | null>(
  async (client) =>
    (await isOwnWorkspace()) ? readSchedule(client, watchlistId.value) : null,
  [],
  [watchlistId, inSample],
);

// The summary line of a stored schedule: its days, its time and its zone,
// then the engine's next refresh in local time.
const scheduleLine = computed(() => {
  const current = schedule.state.value;
  if (current.kind !== 'ready' || current.data === null) return null;
  const names = weekDayNames(locale.value);
  const days = inWeekOrder(current.data.days).map(
    (day) => names.find((item) => item.day === day)?.name ?? day,
  );
  return t('schedule.summary', {
    days: formatList(locale.value, days),
    time: formatLocalTime(locale.value, current.data.local_time),
    zone: current.data.time_zone,
    date: formatInstant(locale.value, current.data.next_run_at),
  });
});

const scheduleOpener = ref<HTMLElement | null>(null);
const scheduleOpen = ref(false);

function closeSchedule(): void {
  scheduleOpen.value = false;
  void nextTick(() => scheduleOpener.value?.focus());
}

function toggleSchedule(opener: HTMLElement): void {
  if (scheduleOpen.value) return closeSchedule();
  if (renaming.value) closeRename();
  scheduleOpener.value = opener;
  scheduleOpen.value = true;
}

function scheduleSaved(document: ScheduleDocument): void {
  schedule.replace(document);
  scheduleOpen.value = false;
  status.value = { key: 'schedule.saved' };
}

function scheduleRemoved(): void {
  schedule.replace(null);
  scheduleOpen.value = false;
  status.value = { key: 'schedule.removed' };
}

// The trail's label: the watchlist's name once it has loaded (D382).
registerScreen({
  label: () =>
    state.value.kind === 'ready'
      ? state.value.data.display_name
      : t('trail.watchlist'),
  parents: () => crumbs,
});
</script>

<template>
  <template v-if="state.kind !== 'ready'">
    <NoticeGroup v-if="status !== null || warnings.length > 0">
      <p v-if="status !== null">
        {{
          status.count === undefined
            ? t(status.key, status.parameters)
            : plural(status.key, status.count, status.parameters)
        }}
      </p>
      <EntryWarningLines :warnings="warnings" />
    </NoticeGroup>
    <ScreenState :state="state" @retry="reload()" />
    <p v-if="unreadable" class="actions">
      <button
        v-if="unreadableEntry !== null"
        type="button"
        class="danger"
        @click="
          openRemoveUnreadable(
            unreadableEntry,
            $event.currentTarget as HTMLElement,
          )
        "
      >
        {{
          t('watchlist.removeUnreadable', {
            index: unreadableEntry.entry_number,
            ticker: unreadableEntry.ticker,
          })
        }}
      </button>
      <button
        type="button"
        class="danger"
        @click="openDelete($event.currentTarget as HTMLElement)"
      >
        {{ t('watchlist.deleteThis') }}
      </button>
    </p>
  </template>
  <template v-else>
    <div class="header-anchor">
      <div class="heading-row">
        <h1 ref="heading" tabindex="-1">{{ state.data.display_name }}</h1>
        <div class="actions">
          <IconButton
            type="button"
            icon="add"
            :label="t('watchlist.addEntries')"
            @click="
              router.push({
                name: 'watchlist-add',
                params: { watchlistId: state.data.watchlist_id },
              })
            "
          />
          <IconButton
            v-if="pricesOn && state.data.entries.length > 0"
            type="button"
            icon="prices"
            :label="t('prices.update')"
            :aria-disabled="prices.running.value ? 'true' : 'false'"
            @click="updatePrices()"
          />
          <RefreshNowButton
            v-if="state.data.entries.length > 0"
            :refresh="refreshStart"
            :watchlist-id="state.data.watchlist_id"
          />
          <IconButton
            v-if="ownWorkspace && schedule.state.value.kind === 'ready'"
            type="button"
            icon="schedule"
            :label="t('schedule.open')"
            :aria-expanded="scheduleOpen ? 'true' : 'false'"
            :aria-controls="scheduleId"
            @click="toggleSchedule($event.currentTarget as HTMLElement)"
          />
          <IconButton
            type="button"
            icon="details"
            :label="t('watchlist.details')"
            :aria-controls="panelId"
            :aria-expanded="isPanelOpenFor(detailsOwner)"
            @click="
              togglePanel({
                owner: detailsOwner,
                trigger: $event.currentTarget as HTMLElement,
                title: t('watchlist.details'),
                body: WatchlistDetails,
                props: {
                  entryCount: state.data.entries.length,
                  createdAt: state.data.created_at,
                },
              })
            "
          />
          <IconButton
            ref="renameButton"
            type="button"
            icon="rename"
            :label="t('watchlist.rename')"
            :aria-expanded="renaming ? 'true' : 'false'"
            :aria-controls="renameId"
            @click="toggleRename()"
          />
          <IconButton
            type="button"
            class="danger"
            icon="delete"
            :label="t('watchlist.delete')"
            @click="openDelete($event.currentTarget as HTMLElement)"
          />
        </div>
      </div>
      <HeaderPanel
        :id="renameId"
        :open="renaming"
        :title="t('watchlist.rename')"
        @close="closeRename()"
      >
        <NameForm
          :initial="state.data.display_name"
          :submit-label="t('watchlist.save')"
          :pending-label="t('actions.saving')"
          :pending="rename.pending.value"
          :error="rename.failure.value"
          @submit="submitRename"
          @cancel="closeRename()"
        />
      </HeaderPanel>
      <HeaderPanel
        :id="scheduleId"
        :open="scheduleOpen && schedule.state.value.kind === 'ready'"
        :title="t('schedule.title', { name: state.data.display_name })"
        @close="closeSchedule()"
      >
        <SchedulePanel
          v-if="schedule.state.value.kind === 'ready'"
          :watchlist-id="state.data.watchlist_id"
          :watchlist-name="state.data.display_name"
          :schedule="schedule.state.value.data"
          :opener="scheduleOpener"
          @saved="scheduleSaved"
          @removed="scheduleRemoved()"
          @close="closeSchedule()"
        />
      </HeaderPanel>
    </div>
    <NoticeGroup v-if="status !== null || warnings.length > 0">
      <p v-if="status !== null">
        {{
          status.count === undefined
            ? t(status.key, status.parameters)
            : plural(status.key, status.count, status.parameters)
        }}
      </p>
      <EntryWarningLines :warnings="warnings" />
    </NoticeGroup>
    <RefreshNowNote
      v-if="state.data.entries.length > 0"
      :refresh="refreshStart"
    />
    <SecIdentityNotice />
    <NoticeGroup v-if="pricesOn && prices.failure.value !== null">
      <p>{{ t('prices.failed') }}</p>
      <p v-if="priceFailureText !== null">{{ priceFailureText }}</p>
      <ActionFailure
        v-else
        :error="prices.failure.value"
        @retry="prices.load()"
      />
      <button
        v-if="priceFailureText !== null || !priceFailureRetries"
        type="button"
        @click="prices.load()"
      >
        {{ t('common.tryAgain') }}
      </button>
    </NoticeGroup>
    <p v-if="pricesOn && priceSummary !== null" class="summary">
      {{ priceSummary }}
    </p>
    <span class="visually-hidden" role="status">{{ priceAnnouncement }}</span>
    <DataTermsLine
      v-if="pricesOn && shownPrices.length > 0"
      :classes="priceClasses"
      :sources="priceSources"
    />
    <p v-if="scheduleLine !== null" class="summary">{{ scheduleLine }}</p>
    <p v-else-if="inSample" class="summary">{{ t('schedule.sampleOnly') }}</p>
    <ScreenState
      v-else-if="ownWorkspace && schedule.state.value.kind === 'error'"
      :state="schedule.state.value"
      @retry="schedule.reload()"
    />
    <EmptyMessage v-if="state.data.entries.length === 0">{{
      t('watchlist.noEntries')
    }}</EmptyMessage>
    <TableScroll v-else>
      <table>
        <thead>
          <tr>
            <template v-for="column in sortColumns" :key="column.key">
              <th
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
              <!-- The prices are in different currencies and are not
                   converted, so the column has no sort (D665). -->
              <th v-if="pricesOn && column.key === 'ticker'" scope="col">
                <TermTrigger
                  :term-id="labelTerms.price"
                  :name="t('watchlist.columns.price')"
                  >{{ t('watchlist.columns.price') }}</TermTrigger
                >
              </th>
            </template>
            <th scope="col" :aria-sort="directionOf(sort, 'asOf') ?? undefined">
              <TermTrigger
                :term-id="labelTerms.asOf"
                :name="t('watchlist.columns.asOf')"
                >{{ t('watchlist.columns.asOf') }}</TermTrigger
              ><SortButton
                :direction="directionOf(sort, 'asOf')"
                :column="t('watchlist.columns.asOf')"
                @sort="sort = nextSort(sort, 'asOf')"
              />
            </th>
            <th scope="col">{{ t('watchlist.columns.options') }}</th>
            <th scope="col">
              <span class="visually-hidden">{{
                t('watchlist.columns.actions')
              }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-for="entry in sortedEntries" :key="entry.index">
            <tr>
              <th scope="row">{{ entry.index }}</th>
              <td>
                <TickerButton :source="currentProfileSource(entry.ticker)" />
              </td>
              <td v-if="pricesOn">
                <PriceCell
                  :ticker="entry.ticker"
                  :as-of="entry.selection.as_of ?? null"
                  :cell="prices.cell(entry)"
                />
              </td>
              <td><StrategyName :method-id="entry.selection.method_id" /></td>
              <td>
                {{
                  entry.selection.as_of
                    ? formatDateOrInstant(locale, entry.selection.as_of)
                    : t('watchlist.latestData')
                }}
              </td>
              <td>
                <EntryOptionsButton
                  :index="entry.index"
                  :ticker="entry.ticker"
                  :method-id="entry.selection.method_id"
                  :open="shownOptions.has(entry.index)"
                  :controls="`entry-options-${entry.index}`"
                  @toggle="
                    toggleOptions(entry.index, entry.selection.method_id)
                  "
                />
              </td>
              <td>
                <RemoveEntryButton
                  :index="entry.index"
                  :ticker="entry.ticker"
                  :method-id="entry.selection.method_id"
                  @open="openRemove(entry, $event)"
                />
              </td>
            </tr>
            <tr
              v-if="shownOptions.has(entry.index)"
              :id="`entry-options-${entry.index}`"
              class="options-row"
            >
              <td :colspan="pricesOn ? 8 : 7">
                <EntryOptions
                  :form="selectionForms.forms.value[entry.selection.method_id]"
                  :selection="
                    entry.selection as unknown as Record<string, unknown>
                  "
                  @retry="selectionForms.load(entry.selection.method_id)"
                />
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </TableScroll>
    <PanelSection heading-id="watchlist-refreshes-heading">
      <template #title>{{ t('watchlist.refreshesHeading') }}</template>
      <RefreshesTable
        :watchlist-id="state.data.watchlist_id"
        empty-key="watchlist.noRefreshes"
      />
    </PanelSection>
    <RemoveEntryDialog
      v-if="removing !== null"
      :watchlist-name="state.data.display_name"
      :entries="state.data.entries"
      :entry="removing"
      :pending="remove.pending.value"
      :error="remove.failure.value"
      :opener="removeOpener"
      @confirm="confirmRemove"
      @cancel="closeRemove()"
      @retry="confirmRemove(lastChoice)"
    />
  </template>
  <ConfirmDialog
    v-if="removingUnreadable !== null"
    :title="
      t('watchlist.removeUnreadableTitle', {
        index: removingUnreadable.entry_number,
        ticker: removingUnreadable.ticker,
      })
    "
    :confirm-label="t('watchlist.removeAction')"
    :pending-label="t('actions.removing')"
    :pending="removeUnreadable.pending.value"
    :error="removeUnreadable.failure.value"
    :opener="unreadableOpener"
    @confirm="confirmRemoveUnreadable()"
    @cancel="closeRemoveUnreadable()"
    @retry="confirmRemoveUnreadable()"
  >
    <p>{{ t('actions.runsKept') }}</p>
  </ConfirmDialog>
  <ConfirmDialog
    v-if="deleting !== null"
    :title="deleteTitle"
    :confirm-label="t('watchlist.delete')"
    :pending-label="t('actions.deleting')"
    :pending="removeWatchlist.pending.value"
    :error="removeWatchlist.failure.value"
    :opener="deleteOpener"
    @confirm="confirmDelete()"
    @cancel="closeDelete()"
    @retry="confirmDelete()"
  >
    <p v-if="deleting.entries !== null">
      {{ plural('watchlist.deleteEntries', deleting.entries) }}
    </p>
    <p>{{ t('actions.runsKept') }}</p>
  </ConfirmDialog>
</template>

<style scoped>
.summary {
  color: var(--color-text-secondary);
  margin-block: 0 var(--space-3);
}

.options-row td {
  white-space: normal;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
