<script setup lang="ts">
import { useMessages } from '../i18n/index.ts';
import TermTrigger from './TermTrigger.vue';

// The six steps of the Try it guide (D338), on its own screen and in the pane
// that stays open beside the screens. `follow` says a step's link was used.
defineEmits<{ follow: [] }>();
const { t } = useMessages();
</script>

<template>
  <ol>
    <i18n-t keypath="tryIt.steps.watchlist" scope="global" tag="li">
      <template #watchlists>
        <RouterLink :to="{ name: 'watchlists' }" @click="$emit('follow')">{{
          t('nav.watchlists')
        }}</RouterLink>
      </template>
    </i18n-t>
    <i18n-t keypath="tryIt.steps.run" scope="global" tag="li">
      <template #runs>
        <RouterLink :to="{ name: 'runs' }" @click="$emit('follow')">{{
          t('nav.runs')
        }}</RouterLink>
      </template>
    </i18n-t>
    <i18n-t keypath="tryIt.steps.compare" scope="global" tag="li">
      <template #refreshes>
        <RouterLink :to="{ name: 'refreshes' }" @click="$emit('follow')">{{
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
        <RouterLink :to="{ name: 'refreshes' }" @click="$emit('follow')">{{
          t('nav.refreshes')
        }}</RouterLink>
      </template>
    </i18n-t>
  </ol>
</template>
