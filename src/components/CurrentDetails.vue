<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { useEngine } from '../api/engine.ts';
import { currentProfileSource } from '../api/identitySource.ts';
import { useMessages } from '../i18n/index.ts';
import TickerDetailsBody from './TickerDetailsBody.vue';

// "Current details" in the panel of a ticker tied to a saved run: today's
// profile of the ticker and what is stored about its company, kept apart from
// the identity the run recorded (D289, D420). A ticker can name another company
// today than when the run was saved, so the section says so in an alert when
// the engine's two instrument identifiers differ, and says it could not tell
// when either is missing. The application only compares what the engine
// served; it derives nothing else.
const props = defineProps<{ ticker: string; runId: string }>();

const { t } = useMessages();
const engine = useEngine();
type Sameness = 'same' | 'different' | 'unknown';
// Null until known, and when no profile is stored: there is nothing to compare.
const sameness = shallowRef<Sameness | null>(null);
let latest = 0;

async function compare(): Promise<void> {
  const current = ++latest;
  sameness.value = null;
  let result: Sameness | null = null;
  try {
    const [run, held] = await Promise.all([
      engine.identities.runIdentity(props.runId),
      engine.identities.currentProfile(props.ticker),
    ]);
    if (held.kind === 'stored') {
      const then = run.instrument_identifier;
      const now = held.profile.instrument_identifier;
      result =
        then === null || now === null
          ? 'unknown'
          : then === now
            ? 'same'
            : 'different';
    }
  } catch {
    // The details below show their own failure; there is nothing to compare.
  }
  if (current === latest) sameness.value = result;
}

watch(() => `${props.ticker}|${props.runId}`, compare, { immediate: true });
</script>

<template>
  <section class="current" aria-labelledby="current-heading">
    <h3 id="current-heading">{{ t('tickerDetails.current.heading') }}</h3>
    <div v-if="sameness === 'different'" class="alert" role="alert">
      <p class="alert-title">
        {{ t('tickerDetails.current.differentTitle', { ticker }) }}
      </p>
      <p>{{ t('tickerDetails.current.differentBody', { ticker }) }}</p>
    </div>
    <p v-else-if="sameness === 'unknown'" class="note">
      {{ t('tickerDetails.current.unknown', { ticker }) }}
    </p>
    <p v-else class="note">
      {{ t('tickerDetails.current.intro', { ticker }) }}
    </p>
    <TickerDetailsBody
      :source="currentProfileSource(ticker)"
      @profile-changed="compare()"
    />
  </section>
</template>

<style scoped>
.current {
  border-block-start: var(--border-width) solid var(--color-border);
  margin-block-start: var(--space-4);
  padding-block-start: var(--space-3);
}

h3 {
  margin-block-start: 0;
}

.note {
  color: var(--color-text-secondary);
  font-size: var(--font-size-small);
}

.alert {
  background: var(--color-caution-bg);
  border: var(--border-width) solid var(--color-caution);
  border-inline-start-width: calc(var(--border-width) * 5);
  border-radius: var(--radius-control);
  color: var(--color-caution);
  margin-block-end: var(--space-3);
  padding: var(--space-2) var(--space-3);
}

.alert p {
  margin: 0;
}

.alert p + p {
  margin-block-start: var(--space-1);
}

.alert-title {
  font-weight: var(--font-weight-medium);
}
</style>
