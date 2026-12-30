<script setup lang="ts">
import { useMessages } from '../i18n/index.ts';
import TermTrigger from './TermTrigger.vue';

// The steps of the Try it guide (D338). A step names a screen as the sidebar
// does and does not link to it, so the person learns to use the sidebar.
const { t } = useMessages();
</script>

<template>
  <ol>
    <i18n-t keypath="tryIt.steps.watchlist" scope="global" tag="li">
      <template #watchlists>
        <strong>{{ t('nav.watchlists') }}</strong>
      </template>
    </i18n-t>
    <i18n-t keypath="tryIt.steps.run" scope="global" tag="li">
      <template #runs>
        <strong>{{ t('nav.runs') }}</strong>
      </template>
    </i18n-t>
    <i18n-t keypath="tryIt.steps.compare" scope="global" tag="li">
      <template #refreshes>
        <strong>{{ t('nav.refreshes') }}</strong>
      </template>
    </i18n-t>
    <i18n-t keypath="tryIt.steps.term" scope="global" tag="li">
      <template #term>
        <TermTrigger term-id="analysis-run" :name="t('tryIt.terms.run')">{{
          t('tryIt.terms.run')
        }}</TermTrigger>
      </template>
    </i18n-t>
    <li>{{ t('tryIt.steps.internet') }}</li>
    <i18n-t keypath="tryIt.steps.identity" scope="global" tag="li">
      <template #settings>
        <strong>{{ t('nav.settings') }}</strong>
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
        <strong>{{ t('nav.refreshes') }}</strong>
      </template>
    </i18n-t>
  </ol>
</template>
