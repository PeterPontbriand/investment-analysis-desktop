<script setup lang="ts">
import { computed, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { pageSize, usePagedList } from '../api/useScreenData.ts';
import { formatCompletion, formatCount } from '../i18n/format.ts';
import { useMessages, type MessageKey } from '../i18n/index.ts';
import { compareLocation, progressLocation } from '../views/navigation.ts';
import EmptyMessage from './EmptyMessage.vue';
import ScreenState from './ScreenState.vue';
import TableScroll from './TableScroll.vue';
import TermName from './TermName.vue';
import { shownEndState } from '../views/overviewModel.ts';
import TermTrigger from './TermTrigger.vue';
import { labelTerms } from '../api/labelTerms.ts';

const props = defineProps<{ watchlistId?: string; emptyKey: MessageKey }>();

const { t, locale } = useMessages();
const engine = useEngine();

// The outcome columns, in the order the engine serves the outcome code set.
const served = ref<string[]>([]);

const list = usePagedList(
  async (client, offset) => {
    if (offset === 0) {
      served.value = await engine.terms.codeSetValues('RunOutcome');
    }
    return (
      await client.get('/v1/refreshes', {
        query: {
          watchlist_id: props.watchlistId,
          limit: String(pageSize),
          offset: String(offset),
        },
      })
    ).data;
  },
  ['references', 'help'],
  [() => props.watchlistId],
);

const columns = computed(() => {
  const state = list.state.value;
  if (state.kind !== 'ready' || state.data.items.length === 0) return [];
  const counted = Object.keys(state.data.items[0]?.outcome_counts ?? {});
  return served.value.filter((code) => counted.includes(code));
});

function countOf(counts: Record<string, number>, code: string): string {
  return formatCount(locale.value, counts[code] ?? 0);
}
</script>

<template>
  <ScreenState
    v-if="list.state.value.kind !== 'ready'"
    :state="list.state.value"
    @retry="list.reload()"
  />
  <EmptyMessage v-else-if="list.state.value.data.items.length === 0">
    {{ t(emptyKey) }}
  </EmptyMessage>
  <template v-else>
    <TableScroll>
      <table>
        <thead>
          <tr>
            <th scope="col">{{ t('refreshes.columns.completed') }}</th>
            <th scope="col">{{ t('refreshes.columns.watchlist') }}</th>
            <th class="num" scope="col">{{ t('refreshes.columns.runs') }}</th>
            <th v-for="code in columns" :key="code" class="num" scope="col">
              <TermName code-set="RunOutcome" :code="code" />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="refresh in list.state.value.data.items"
            :key="refresh.refresh_id"
          >
            <th scope="row">
              <RouterLink :to="compareLocation(refresh.refresh_id)">{{
                formatCompletion(
                  locale,
                  refresh.first_completed_at,
                  refresh.last_completed_at,
                  refresh.started_at,
                ) ?? t('refreshes.noTime')
              }}</RouterLink>
              <RouterLink
                v-if="engine.follower.runningId.value === refresh.refresh_id"
                class="running-note"
                :to="progressLocation(refresh.refresh_id)"
                >{{ t('refresh.runningTag') }}</RouterLink
              >
              <!-- How the refresh ended, when not completed (D571). -->
              <span
                v-if="shownEndState(refresh) !== null"
                class="running-note end-note"
                ><TermName
                  code-set="RefreshEndState"
                  :code="shownEndState(refresh) ?? ''"
              /></span>
            </th>
            <td>
              <template v-if="refresh.watchlist_name !== null">{{
                refresh.watchlist_name
              }}</template>
              <TermTrigger
                v-else
                :term-id="labelTerms.adHocEntries"
                :name="t('refreshes.adHoc')"
                >{{ t('refreshes.adHoc') }}</TermTrigger
              >
            </td>
            <td class="num">{{ formatCount(locale, refresh.run_count) }}</td>
            <td v-for="code in columns" :key="code" class="num">
              {{ countOf(refresh.outcome_counts, code) }}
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
.running-note {
  font-size: var(--font-size-small);
  margin-inline-start: var(--space-2);
}
</style>
