<script setup lang="ts">
/* global HTMLElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, onMounted, ref, useId } from 'vue';
import { useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { readSchedules } from '../api/schedules.ts';
import { readWatchlists } from '../api/watchlists.ts';
import { useScreenData } from '../api/useScreenData.ts';
import EmptyMessage from '../components/EmptyMessage.vue';
import HeaderPanel from '../components/HeaderPanel.vue';
import NameForm from '../components/NameForm.vue';
import IconButton from '../components/IconButton.vue';
import NoticeGroup from '../components/NoticeGroup.vue';
import ScreenState from '../components/ScreenState.vue';
import SortButton from '../components/SortButton.vue';
import TableScroll from '../components/TableScroll.vue';
import { useAction } from '../composables/useAction.ts';
import { takeNotice } from '../composables/useNotice.ts';
import { formatCount, formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';
import {
  directionOf,
  nextSort,
  sortItems,
  type TableSort,
} from './tableSort.ts';

const { t, plural, locale } = useMessages();
const router = useRouter();
const engine = useEngine();
// The next scheduled refresh shows only in the user's own workspace, because a
// sample workspace's schedule never runs (D540, D541).
const scheduled = computed(() => engine.workspace.active.value === 'user');
// A computed source, so that only a change of its value reads the list again.
const inSample = computed(() => engine.workspace.active.value === 'sample');

// Whether the user's own workspace is in use, once the engine said which one
// is; false when that cannot be read.
async function ownWorkspace(): Promise<boolean> {
  if (engine.workspace.active.value === null)
    await engine.workspace.load().catch(() => {});
  return engine.workspace.active.value === 'user';
}

const { state, reload } = useScreenData(
  async (client) => {
    const [list, schedules] = await Promise.all([
      readWatchlists(client),
      ownWorkspace().then((own) => (own ? readSchedules(client) : [])),
    ]);
    const next = new Map(
      schedules.map((one) => [one.watchlist_id, one.next_run_at]),
    );
    return {
      items: list.map((item) => ({
        ...item,
        next_run_at: next.get(item.watchlist_id) ?? null,
      })),
    };
  },
  [],
  // A switch to or from a sample workspace reads the list again; learning the
  // kind of the workspace at start-up does not.
  [inSample],
);

// What the user's last action did, from the screen that sent them here (D220).
const notice = takeNotice();
const heading = ref<HTMLElement | null>(null);
onMounted(() => {
  if (notice !== null) heading.value?.focus();
});

type SortKey = 'name' | 'entries' | 'created' | 'updated' | 'next';
const sort = ref<TableSort<SortKey> | null>(null);
const collator = computed(() => new Intl.Collator(locale.value));
const items = computed(() =>
  state.value.kind === 'ready'
    ? sortItems(
        state.value.data.items,
        sort.value,
        (item, key) =>
          key === 'name'
            ? item.display_name
            : key === 'entries'
              ? item.entry_count
              : key === 'created'
                ? Date.parse(item.created_at)
                : key === 'next'
                  ? item.next_run_at === null
                    ? null
                    : Date.parse(item.next_run_at)
                  : item.updated_at === null
                    ? null
                    : Date.parse(item.updated_at),
        collator.value.compare,
      )
    : [],
);

const allColumns = [
  { key: 'name', label: 'watchlists.columns.name' },
  { key: 'entries', label: 'watchlists.columns.entries' },
  { key: 'created', label: 'watchlists.columns.created' },
  { key: 'updated', label: 'watchlists.columns.updated' },
  { key: 'next', label: 'watchlists.columns.nextRefresh' },
] as const;
const columns = computed(() =>
  allColumns.filter((column) => column.key !== 'next' || scheduled.value),
);

const creating = ref(false);
const newButton = ref<{ focus: () => void } | null>(null);
const create = useAction();
const formId = useId();

function toggleForm(): void {
  if (creating.value) return closeForm();
  create.clear();
  creating.value = true;
}

function closeForm(): void {
  creating.value = false;
  create.clear();
  void nextTick(() => newButton.value?.focus());
}

async function submit(name: string): Promise<void> {
  const result = await create.run((client) =>
    client.post('/v1/watchlists', { body: { name } }),
  );
  if (result?.ok)
    await router.push({
      name: 'watchlist',
      params: { watchlistId: result.value.data.watchlist_id },
    });
}

// The trail's label for this screen (D382); it has no screen above it.
registerScreen({ label: () => t('nav.watchlists'), parents: () => [] });
</script>

<template>
  <div class="header-anchor">
    <div class="heading-row">
      <h1 ref="heading" tabindex="-1">{{ t('nav.watchlists') }}</h1>
      <IconButton
        ref="newButton"
        type="button"
        icon="add"
        :label="t('watchlists.newWatchlist')"
        :aria-expanded="creating ? 'true' : 'false'"
        :aria-controls="formId"
        @click="toggleForm()"
      />
    </div>
    <HeaderPanel
      :id="formId"
      :open="creating"
      :title="t('watchlists.newWatchlist')"
      @close="closeForm()"
    >
      <NameForm
        initial=""
        :submit-label="t('watchlists.create')"
        :pending-label="t('actions.saving')"
        :pending="create.pending.value"
        :error="create.failure.value"
        @submit="submit"
        @cancel="closeForm()"
      />
    </HeaderPanel>
  </div>
  <NoticeGroup v-if="notice !== null">
    <p>
      {{
        notice.count === undefined
          ? t(notice.key, notice.parameters)
          : plural(notice.key, notice.count, notice.parameters)
      }}
    </p>
  </NoticeGroup>
  <ScreenState v-if="state.kind !== 'ready'" :state="state" @retry="reload()" />
  <EmptyMessage v-else-if="state.data.items.length === 0">{{
    t('watchlists.empty')
  }}</EmptyMessage>
  <TableScroll v-else>
    <table>
      <thead>
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            :class="{ num: column.key === 'entries' }"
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
        <tr v-for="item in items" :key="item.watchlist_id">
          <th scope="row">
            <RouterLink
              :to="{
                name: 'watchlist',
                params: { watchlistId: item.watchlist_id },
              }"
            >
              {{ item.display_name }}
            </RouterLink>
          </th>
          <td class="num">{{ formatCount(locale, item.entry_count) }}</td>
          <td>{{ formatInstant(locale, item.created_at) }}</td>
          <td>
            {{
              item.updated_at === null
                ? t('common.noValue')
                : formatInstant(locale, item.updated_at)
            }}
          </td>
          <td v-if="scheduled">
            {{
              item.next_run_at === null
                ? t('common.noValue')
                : formatInstant(locale, item.next_run_at)
            }}
          </td>
        </tr>
      </tbody>
    </table>
  </TableScroll>
</template>
