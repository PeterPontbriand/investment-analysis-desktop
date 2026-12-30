<script setup lang="ts">
/* global HTMLElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, ref, watch } from 'vue';
import { useEngine } from '../api/engine.ts';
import {
  tryItDocked,
  tryItPaneId,
  tryItRequests,
} from '../composables/useTryIt.ts';
import { formatDate } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import TryItSteps from './TryItSteps.vue';

// The Try it guide (D338, D459, D466, D467) beside the screen on show, so that
// a person reads a step while doing it. It is the only place the guide shows.
// It says the sample is a snapshot, from the date the engine gives. Its only
// company names are the tickers it suggests for the entry to add, and it keeps
// no tick marks.
// The pane is as tall as its steps, and scrolls when they are taller than the
// window.
const { t, locale } = useMessages();
const engine = useEngine();
const heading = ref<HTMLElement | null>(null);
const inSample = computed(() => engine.workspace.active.value === 'sample');
const open = computed(() => tryItDocked.value && inSample.value);
const preparedOn = computed(() =>
  engine.workspace.builtOn.value === null
    ? null
    : formatDate(locale.value, engine.workspace.builtOn.value),
);
watch(inSample, (value) => {
  if (!value) tryItDocked.value = false;
});
watch(tryItRequests, () => {
  void nextTick(() => heading.value?.focus());
});
</script>

<template>
  <aside
    v-if="open"
    :id="tryItPaneId"
    class="try-it-pane"
    aria-labelledby="try-it-pane-heading"
  >
    <div class="head">
      <h2 id="try-it-pane-heading" ref="heading" tabindex="-1">
        {{ t('tryIt.heading') }}
      </h2>
      <button type="button" @click="tryItDocked = false">
        {{ t('tryIt.close') }}
      </button>
    </div>
    <p>{{ t('tryIt.intro') }}</p>
    <p v-if="preparedOn !== null">
      {{ t('tryIt.snapshot', { date: preparedOn }) }}
    </p>
    <TryItSteps />
  </aside>
</template>

<style scoped>
.try-it-pane {
  align-self: flex-start;
  background: var(--color-surface-raised);
  border-block-end: var(--border-width) solid var(--color-border);
  border-end-end-radius: var(--radius-control);
  border-inline-end: var(--border-width) solid var(--color-border);
  box-sizing: border-box;
  flex: 0 0 17rem;
  inset-block-start: 0;
  max-block-size: 100vh;
  overflow-y: auto;
  padding: var(--space-4);
  position: sticky;
}

.head {
  align-items: center;
  display: flex;
  gap: var(--space-2);
  justify-content: space-between;
}

.head h2 {
  margin-block: 0;
}

.try-it-pane :deep(ol) {
  padding-inline-start: var(--space-4);
}

.try-it-pane :deep(li) {
  margin-block-end: var(--space-3);
}

/* A narrow window has no room for a third column, so the steps go below. */
@media (max-width: 60rem) {
  .try-it-pane {
    block-size: 35vh;
    border-block-end: 0;
    border-block-start: var(--border-width) solid var(--color-border);
    border-end-end-radius: 0;
    border-inline-end: 0;
    inset-block: auto 0;
    inset-inline: calc(
        var(--sidebar-size) + 2 * var(--space-3) + var(--border-width)
      )
      0;
    position: fixed;
    z-index: 6;
  }
}
</style>
