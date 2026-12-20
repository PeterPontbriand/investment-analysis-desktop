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
import TermName from './TermName.vue';

// The facts of one refresh in one cell (D564): a pill for each nonzero run
// outcome in the engine's order, the entries that saved no run, and the end
// state when it is not `completed`. A refresh that runs links to its progress.
// `outcomeOrder` is the engine's order of the outcome code set. The comparison
// shows its own outcome pills and running notice, so it shows only the
// record's facts (`recordOnly`, D571).
const props = defineProps<{
  refresh: RecordFacts & {
    refresh_id: string;
    outcome_counts: Record<string, number>;
  };
  outcomeOrder: string[];
  recordOnly?: boolean;
}>();

const { t } = useMessages();
const engine = useEngine();

const outcomes = computed(() => {
  if (props.recordOnly) return [];
  const counts = props.refresh.outcome_counts;
  return props.outcomeOrder
    .filter((code) => (counts[code] ?? 0) > 0)
    .map((code) => ({ code, count: counts[code] ?? 0 }));
});
const withoutRun = computed(() => entriesWithoutRun(props.refresh));
const endState = computed(() => shownEndState(props.refresh));
const running = computed(
  () =>
    !props.recordOnly &&
    engine.follower.runningId.value === props.refresh.refresh_id,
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
    <li v-if="endState !== null" class="end-state">
      <TermName code-set="RefreshEndState" :code="endState" />
    </li>
    <li v-if="running">
      <RouterLink
        class="running-note"
        :to="progressLocation(refresh.refresh_id)"
        >{{ t('refresh.runningTag') }}</RouterLink
      >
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

.end-state {
  color: var(--color-text-secondary);
}
</style>
