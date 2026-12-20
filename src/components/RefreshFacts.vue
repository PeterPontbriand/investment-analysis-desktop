<script setup lang="ts">
import { computed } from 'vue';
import { useEngine } from '../api/engine.ts';
import { labelTerms } from '../api/labelTerms.ts';
import { useMessages } from '../i18n/index.ts';
import { progressLocation } from '../views/navigation.ts';
import {
  entriesWithoutRun,
  shownEndState,
  type RecordFacts,
} from '../views/overviewModel.ts';
import OutcomePill from './OutcomePill.vue';
import { endStateTone } from './outcomeTone.ts';

// The facts of one refresh in one cell (D564): a pill for each nonzero run
// outcome in the engine's order, the entries that saved no run, and the end
// state as a pill when it is not `completed`. A refresh that runs links to its progress.
// `outcomeOrder` is the engine's order of the outcome code set. The comparison
// shows its own outcome pills and running notice, so it shows only the
// record's facts (`recordOnly`, D571). The default slot adds more pills at
// the end, as list items; with no refresh, the cell holds only those.
const props = defineProps<{
  refresh:
    | (RecordFacts & {
        refresh_id: string;
        outcome_counts: Record<string, number>;
      })
    | null;
  outcomeOrder: string[];
  recordOnly?: boolean;
}>();

const { t } = useMessages();
const engine = useEngine();

const outcomes = computed(() => {
  if (props.recordOnly || props.refresh === null) return [];
  const counts = props.refresh.outcome_counts;
  return props.outcomeOrder
    .filter((code) => (counts[code] ?? 0) > 0)
    .map((code) => ({ code, count: counts[code] ?? 0 }));
});
const withoutRun = computed(() =>
  props.refresh === null
    ? { unexpected: 0, notStarted: 0 }
    : entriesWithoutRun(props.refresh),
);
const endState = computed(() =>
  props.refresh === null ? null : shownEndState(props.refresh),
);
const runningId = computed(() =>
  props.recordOnly ||
  props.refresh === null ||
  engine.follower.runningId.value !== props.refresh.refresh_id
    ? null
    : props.refresh.refresh_id,
);
</script>

<template>
  <ul class="facts">
    <li v-for="item in outcomes" :key="item.code">
      <OutcomePill :code="item.code" :count="item.count" />
    </li>
    <li v-if="withoutRun.unexpected > 0">
      <OutcomePill
        code="failed"
        :count="withoutRun.unexpected"
        :label="t('refresh.unexpected')"
        :term-id="labelTerms.unexpectedProblem"
      />
    </li>
    <li v-if="withoutRun.notStarted > 0">
      <OutcomePill
        code="not_started"
        :count="withoutRun.notStarted"
        :label="t('overview.notStarted')"
        :term-id="labelTerms.notStarted"
      />
    </li>
    <li v-if="endState !== null">
      <OutcomePill
        code-set="RefreshEndState"
        :code="endState"
        :tone="endStateTone(endState)"
      />
    </li>
    <slot />
    <li v-if="runningId !== null">
      <RouterLink class="running-note" :to="progressLocation(runningId)">{{
        t('refresh.runningTag')
      }}</RouterLink>
    </li>
  </ul>
</template>

<style scoped>
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}
</style>
