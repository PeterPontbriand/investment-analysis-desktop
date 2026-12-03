<script setup lang="ts">
import { computed } from 'vue';
import { useEngine } from '../api/engine.ts';
import SecIdentityNotice from '../components/SecIdentityNotice.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { formatDate } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';

// The Try it guide (D338, D459, D466, D467): six steps in the application's own
// words, each linking the screen it describes. The first four work offline; the
// last two add and refresh an entry, which need the SEC identity and the
// internet, so the identity notice shows at the top when none is set. Every
// analysis term is a trigger into the engine's help, so nothing of the
// engine's is copied. It names no company, number or data source and keeps no
// tick marks. It says the sample is a snapshot, from the date the engine gives.
const { t, locale } = useMessages();
const engine = useEngine();
const preparedOn = computed(() =>
  engine.workspace.builtOn.value === null
    ? null
    : formatDate(locale.value, engine.workspace.builtOn.value),
);

registerScreen({ label: () => t('tryIt.heading'), parents: () => [] });
</script>

<template>
  <h1>{{ t('tryIt.heading') }}</h1>
  <p v-if="engine.workspace.active.value !== 'sample'" role="status">
    {{ t('tryIt.notOpen') }}
    <RouterLink :to="{ name: 'getting-started' }">{{
      t('nav.gettingStarted')
    }}</RouterLink>
  </p>
  <div v-else class="text">
    <p>{{ t('tryIt.intro') }}</p>
    <p v-if="preparedOn !== null">
      {{ t('tryIt.snapshot', { date: preparedOn }) }}
    </p>
    <SecIdentityNotice />
    <ol>
      <i18n-t keypath="tryIt.steps.watchlist" scope="global" tag="li">
        <template #watchlists>
          <RouterLink :to="{ name: 'watchlists' }">{{
            t('nav.watchlists')
          }}</RouterLink>
        </template>
      </i18n-t>
      <i18n-t keypath="tryIt.steps.run" scope="global" tag="li">
        <template #runs>
          <RouterLink :to="{ name: 'runs' }">{{ t('nav.runs') }}</RouterLink>
        </template>
      </i18n-t>
      <i18n-t keypath="tryIt.steps.compare" scope="global" tag="li">
        <template #refreshes>
          <RouterLink :to="{ name: 'refreshes' }">{{
            t('nav.refreshes')
          }}</RouterLink>
        </template>
      </i18n-t>
      <i18n-t keypath="tryIt.steps.term" scope="global" tag="li">
        <template #term>
          <TermTrigger term-id="analysis-run" :name="t('tryIt.terms.run')">{{
            t('tryIt.terms.run')
          }}</TermTrigger>
        </template>
      </i18n-t>
      <i18n-t keypath="tryIt.steps.add" scope="global" tag="li">
        <template #ticker>
          <TermTrigger term-id="ticker" :name="t('tryIt.terms.ticker')">{{
            t('tryIt.terms.ticker')
          }}</TermTrigger>
        </template>
      </i18n-t>
      <i18n-t keypath="tryIt.steps.refresh" scope="global" tag="li">
        <template #refreshes>
          <RouterLink :to="{ name: 'refreshes' }">{{
            t('nav.refreshes')
          }}</RouterLink>
        </template>
      </i18n-t>
    </ol>
  </div>
</template>

<style scoped>
.text {
  max-inline-size: 48rem;
}
</style>
