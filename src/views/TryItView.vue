<script setup lang="ts">
import { useEngine } from '../api/engine.ts';
import TermTrigger from '../components/TermTrigger.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { useMessages } from '../i18n/index.ts';

// The Try it guide (D338, D459): six steps in the application's own words, each
// linking the screen it describes. Every analysis term is a trigger into the
// engine's help, so nothing of the engine's is copied. It names no company,
// number or data source and keeps no tick marks.
const { t } = useMessages();
const engine = useEngine();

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
