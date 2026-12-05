<script setup lang="ts">
/* global HTMLElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useScreenData } from '../api/useScreenData.ts';
import EmptyMessage from '../components/EmptyMessage.vue';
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
const { state, reload } = useScreenData(
  async (client) => (await client.get('/v1/watchlists')).data,
  [],
);

// What the user's last action did, from the screen that sent them here (D220).
const notice = takeNotice();
const heading = ref<HTMLElement | null>(null);
onMounted(() => {
  if (notice !== null) heading.value?.focus();
});

type SortKey = 'name' | 'entries' | 'created' | 'updated';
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
                : item.updated_at === null
                  ? null
                  : Date.parse(item.updated_at),
        collator.value.compare,
      )
    : [],
);

const columns = [
  { key: 'name', label: 'watchlists.columns.name' },
  { key: 'entries', label: 'watchlists.columns.entries' },
  { key: 'created', label: 'watchlists.columns.created' },
  { key: 'updated', label: 'watchlists.columns.updated' },
] as const;

const creating = ref(false);
const newButton = ref<{ focus: () => void } | null>(null);
const create = useAction();

function openForm(): void {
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
  <div class="heading-row">
    <h1 ref="heading" tabindex="-1">{{ t('nav.watchlists') }}</h1>
    <IconButton
      v-if="!creating"
      ref="newButton"
      type="button"
      icon="add"
      :label="t('watchlists.newWatchlist')"
      @click="openForm()"
    />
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
  <NameForm
    v-if="creating"
    initial=""
    :submit-label="t('watchlists.create')"
    :pending-label="t('actions.saving')"
    :pending="create.pending.value"
    :error="create.failure.value"
    @submit="submit"
    @cancel="closeForm()"
  />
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
        </tr>
      </tbody>
    </table>
  </TableScroll>
</template>
