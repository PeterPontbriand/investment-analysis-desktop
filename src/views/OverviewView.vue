<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { labelTerms } from '../api/labelTerms.ts';
import { isEnded } from '../api/refreshes.ts';
import { readSchedules } from '../api/schedules.ts';
import { pageSize, useScreenData } from '../api/useScreenData.ts';
import { readWatchlists } from '../api/watchlists.ts';
import EmptyMessage from '../components/EmptyMessage.vue';
import PanelSection from '../components/PanelSection.vue';
import RefreshFacts from '../components/RefreshFacts.vue';
import ScreenState from '../components/ScreenState.vue';
import TableScroll from '../components/TableScroll.vue';
import TermName from '../components/TermName.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { formatCompletion, formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { compareLocation } from './navigation.ts';
import {
  recentRefreshCount,
  watchlistsToCheck,
  type RefreshItem,
} from './overviewModel.ts';

// "Is everything fine?" in one look (D562 to D575): the watchlists whose
// latest refresh did not fully complete, then the latest refreshes. One load, one
// loading state and one failure state for both panels (D568).
const { t, locale } = useMessages();
const engine = useEngine();
const router = useRouter();

// A sample workspace's schedules never run (D541), so only the user's own
// workspace reads them.
async function ownWorkspace(): Promise<boolean> {
  if (engine.workspace.active.value === null)
    await engine.workspace.load().catch(() => {});
  return engine.workspace.active.value === 'user';
}

const { state, reload } = useScreenData(
  async (client) => {
    const [outcomeOrder, refreshes, watchlists, schedules] = await Promise.all([
      engine.terms.codeSetValues('RunOutcome'),
      client.get('/v1/refreshes', { query: { limit: recentRefreshCount } }),
      readWatchlists(client),
      ownWorkspace().then((own) => (own ? readSchedules(client) : [])),
    ]);
    const toCheck = watchlistsToCheck(watchlists, schedules);
    return {
      outcomeOrder,
      refreshes: refreshes.data.items,
      toCheck,
      // With no refresh and nothing missed, the recent panel's empty line
      // already says it (D567).
      showChecks:
        toCheck.length > 0 ||
        watchlists.some((item) => item.latest_refresh !== null),
    };
  },
  ['references', 'help'],
);

// A refresh that ends while the screen is open, a scheduled one too, changes
// what it shows, so it loads again (D570). The screen asks the engine for a
// running refresh when it opens, so it follows one that a schedule started.
onMounted(() => {
  void engine.follower.discover();
});
watch(
  () => engine.follower.current.value?.state,
  (now, before) => {
    if (now !== undefined && before !== undefined)
      if (!isEnded(before) && isEnded(now)) void reload();
  },
);

const timeOf = (refresh: RefreshItem): string =>
  formatCompletion(
    locale.value,
    refresh.first_completed_at,
    refresh.last_completed_at,
    refresh.started_at,
  ) ?? t('refreshes.noTime');

// Every watchlist to check can be reached from here, a page at a time as in
// the app's other long lists; the recent panel keeps its fixed row count.
const checksShown = ref(pageSize);

// The trail's label for this screen (D382); it has no screen above it.
registerScreen({ label: () => t('nav.overview'), parents: () => [] });
</script>

<template>
  <h1>{{ t('nav.overview') }}</h1>
  <ScreenState v-if="state.kind !== 'ready'" :state="state" @retry="reload()" />
  <template v-else>
    <PanelSection
      v-if="state.data.showChecks"
      heading-id="watchlists-to-check"
      bare
    >
      <template #title>{{ t('overview.check.heading') }}</template>
      <EmptyMessage v-if="state.data.toCheck.length === 0">{{
        t('overview.check.empty')
      }}</EmptyMessage>
      <TableScroll v-else>
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('overview.columns.watchlist') }}</th>
              <th scope="col">{{ t('overview.columns.latestRefresh') }}</th>
              <th scope="col">{{ t('overview.columns.outcomes') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in state.data.toCheck.slice(0, checksShown)"
              :key="item.watchlist.watchlist_id"
            >
              <th scope="row">
                <RouterLink
                  :to="{
                    name: 'watchlist',
                    params: { watchlistId: item.watchlist.watchlist_id },
                  }"
                  >{{ item.watchlist.display_name }}</RouterLink
                >
              </th>
              <td>
                <RouterLink
                  v-if="item.refresh !== null"
                  :to="compareLocation(item.refresh.refresh_id)"
                  >{{ timeOf(item.refresh) }}</RouterLink
                >
                <template v-else>{{ t('overview.check.noRefresh') }}</template>
              </td>
              <td>
                <RefreshFacts
                  v-if="item.refresh !== null"
                  :refresh="item.refresh"
                  :outcome-order="state.data.outcomeOrder"
                />
                <p v-if="item.missed !== null" class="missed">
                  {{
                    t('overview.check.missed', {
                      time: formatInstant(locale, item.missed.dueAt),
                    })
                  }}
                  <TermName
                    code-set="DueResultName"
                    :code="item.missed.result"
                  />
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </TableScroll>
      <p v-if="state.data.toCheck.length > checksShown">
        <button type="button" @click="checksShown += pageSize">
          {{ t('common.showMore') }}
        </button>
      </p>
    </PanelSection>
    <PanelSection heading-id="recent-refreshes" bare>
      <template #title>{{ t('overview.recent.heading') }}</template>
      <template v-if="state.data.refreshes.length === 0">
        <EmptyMessage>{{ t('overview.recent.empty') }}</EmptyMessage>
        <p>
          <button type="button" @click="router.push({ name: 'watchlists' })">
            {{ t('overview.recent.openWatchlists') }}
          </button>
        </p>
      </template>
      <template v-else>
        <TableScroll>
          <table>
            <thead>
              <tr>
                <th scope="col">{{ t('overview.columns.completed') }}</th>
                <th scope="col">{{ t('overview.columns.watchlist') }}</th>
                <th scope="col">{{ t('overview.columns.startedBy') }}</th>
                <th scope="col">{{ t('overview.columns.outcomes') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="refresh in state.data.refreshes"
                :key="refresh.refresh_id"
              >
                <th scope="row">
                  <RouterLink :to="compareLocation(refresh.refresh_id)">{{
                    timeOf(refresh)
                  }}</RouterLink>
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
                <td>
                  <TermName
                    v-if="refresh.origin_kind !== null"
                    code-set="RefreshOriginKind"
                    :code="refresh.origin_kind"
                  />
                </td>
                <td>
                  <RefreshFacts
                    :refresh="refresh"
                    :outcome-order="state.data.outcomeOrder"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <p>
          <button type="button" @click="router.push({ name: 'refreshes' })">
            {{ t('overview.recent.all') }}
          </button>
        </p>
      </template>
    </PanelSection>
  </template>
</template>

<style scoped>
.missed {
  margin-block: 0;
}
</style>
