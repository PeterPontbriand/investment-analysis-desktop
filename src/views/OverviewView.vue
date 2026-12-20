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
import OutcomePill from '../components/OutcomePill.vue';
import { dueResultTone } from '../components/outcomeTone.ts';
import PanelSection from '../components/PanelSection.vue';
import RefreshNowButton from '../components/RefreshNowButton.vue';
import RefreshNowNote from '../components/RefreshNowNote.vue';
import RefreshFacts from '../components/RefreshFacts.vue';
import ScreenState from '../components/ScreenState.vue';
import TableScroll from '../components/TableScroll.vue';
import TermName from '../components/TermName.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { useRefreshStart } from '../composables/useRefreshStart.ts';
import { registerScreen } from '../composables/useTrail.ts';
import { formatCompletion, formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { compareLocation } from './navigation.ts';
import {
  recentRefreshCount,
  watchlistsToCheck,
  type CheckReason,
  type RefreshItem,
  type WatchlistToCheck,
} from './overviewModel.ts';

// "Is everything fine?" in one look (D562 to D575): the watchlists whose
// latest refresh did not fully complete, then the latest refreshes. One load, one
// loading state and one failure state for both panels (D568).
const { t, plural, locale } = useMessages();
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

// "Refresh now" on each watchlist to check (D592), as on the watchlist
// screen: a start opens the refresh's progress.
const refreshStart = useRefreshStart();

// One sentence on why a watchlist is listed (D591): its most serious reason,
// and how many other reasons it has.
function reasonText(reason: CheckReason): string {
  switch (reason.kind) {
    case 'ended':
      return t(`overview.check.why.${reason.state}`);
    case 'missed':
      return t('overview.check.why.missed', {
        time: formatInstant(locale.value, reason.missed.dueAt),
      });
    case 'failedResults':
    case 'unexpected':
    case 'notStarted':
      return plural(`overview.check.why.${reason.kind}`, reason.count);
  }
}

function why(item: WatchlistToCheck): string {
  const [first, ...rest] = item.reasons;
  const reason = first === undefined ? '' : reasonText(first);
  return rest.length === 0
    ? t('overview.check.why.one', { reason })
    : plural('overview.check.why.more', rest.length, { reason });
}

// The sentence links to the comparison when its reason comes from the latest
// refresh; a missed scheduled refresh has no refresh to show.
function whyLink(item: WatchlistToCheck) {
  return item.refresh !== null && item.reasons[0]?.kind !== 'missed'
    ? compareLocation(item.refresh.refresh_id)
    : null;
}

// Who started what the row is listed for: the schedule when its leading
// reason is a missed scheduled refresh, else whoever started the latest
// refresh.
function startedBy(item: WatchlistToCheck) {
  return item.reasons[0]?.kind === 'missed'
    ? 'schedule'
    : (item.refresh?.origin_kind ?? null);
}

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
      <template v-else>
        <p>{{ t('overview.check.intro') }}</p>
        <TableScroll>
          <table>
            <thead>
              <tr>
                <th scope="col">{{ t('overview.columns.watchlist') }}</th>
                <th scope="col">{{ t('overview.columns.latestRefresh') }}</th>
                <th scope="col">{{ t('overview.columns.startedBy') }}</th>
                <th scope="col">{{ t('overview.columns.why') }}</th>
                <th scope="col">{{ t('overview.columns.outcomes') }}</th>
                <th scope="col">
                  <span class="visually-hidden">{{
                    t('overview.columns.actions')
                  }}</span>
                </th>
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
                  <template v-else>{{
                    t('overview.check.noRefresh')
                  }}</template>
                </td>
                <td>
                  <TermName
                    v-if="startedBy(item) !== null"
                    code-set="RefreshOriginKind"
                    :code="startedBy(item)!"
                    :label="t(`overview.origin.${startedBy(item)!}`)"
                  />
                </td>
                <td class="why">
                  <RouterLink
                    v-if="whyLink(item) !== null"
                    :to="whyLink(item)!"
                    >{{ why(item) }}</RouterLink
                  >
                  <template v-else>{{ why(item) }}</template>
                </td>
                <td>
                  <RefreshFacts
                    :refresh="item.refresh"
                    :outcome-order="state.data.outcomeOrder"
                  >
                    <li v-if="item.missed !== null">
                      <OutcomePill
                        code-set="DueResultName"
                        :code="item.missed.result"
                        :label="t(`overview.due.${item.missed.result}`)"
                        :tone="dueResultTone(item.missed.result)"
                      />
                    </li>
                  </RefreshFacts>
                </td>
                <td>
                  <RefreshNowButton
                    :refresh="refreshStart"
                    :watchlist-id="item.watchlist.watchlist_id"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <RefreshNowNote
          v-if="refreshStart.failure.value !== null"
          :refresh="refreshStart"
        />
        <p v-if="state.data.toCheck.length > checksShown">
          <button type="button" @click="checksShown += pageSize">
            {{ t('common.showMore') }}
          </button>
        </p>
      </template>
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
                    :label="t(`overview.origin.${refresh.origin_kind}`)"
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
/* The sentence wraps, so the outcomes and the button stay in view (D591). */
.why {
  min-inline-size: 16rem;
  white-space: normal;
}
</style>
