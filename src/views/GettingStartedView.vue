<script setup lang="ts">
import PanelSection from '../components/PanelSection.vue';
import AppIcon from '../components/AppIcon.vue';
import { computed, onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useScreenData } from '../api/useScreenData.ts';
import ScreenState from '../components/ScreenState.vue';
import OpenSampleButton from '../components/OpenSampleButton.vue';
import TermTrigger from '../components/TermTrigger.vue';
import {
  openTryIt,
  tryItDocked,
  tryItPaneId,
} from '../composables/useTryIt.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';

// What the application does and does not do, and what each screen is for
// (D371, D372). It explains no engine term: each is a trigger that does. A
// screen's link and a term's trigger are never one inside the other (D317).
const { t } = useMessages();
const engine = useEngine();

// Only the guide's line waits for the help index; the rest always shows (D373).
const guideId = 'beginner-guide';
const { state, reload } = useScreenData(() => engine.terms.helpIndex(), []);
const guide = computed(() => {
  if (state.value.kind !== 'ready') return null;
  const { data, contentLanguage } = state.value.data;
  const listed = data.documents.find((item) => item.id === guideId);
  return listed === undefined
    ? null
    : { title: listed.title, lang: contentLanguage };
});

// A term read while the index could not be is plain text, so the lines are made
// again once "Try again" has read it.
const reads = ref(0);
async function retry(): Promise<void> {
  await reload();
  reads.value += 1;
}

// The trail's label for this screen (D382); it has no screen above it.
// The sample's offer reads the workspace when the screen opens (D459, D465).
onMounted(() => {
  if (engine.info.supportsWorkspaces.value === true)
    void engine.workspace.load().catch(() => {});
});

registerScreen({ label: () => t('nav.gettingStarted'), parents: () => [] });
</script>

<template>
  <h1>{{ t('nav.gettingStarted') }}</h1>
  <div :key="reads" class="text panel">
    <div class="lead">
      <AppIcon />
      <i18n-t keypath="gettingStarted.intro" scope="global" tag="p">
        <template #strategies>
          <TermTrigger
            term-id="analysis-strategy"
            :name="t('gettingStarted.terms.strategies')"
            >{{ t('gettingStarted.terms.strategies') }}</TermTrigger
          >
        </template>
        <template #tickers>
          <TermTrigger
            term-id="ticker"
            :name="t('gettingStarted.terms.tickers')"
            >{{ t('gettingStarted.terms.tickers') }}</TermTrigger
          >
        </template>
      </i18n-t>
    </div>
    <p>{{ t('gettingStarted.engine') }}</p>
    <p>{{ t('gettingStarted.included') }}</p>
    <p>{{ t('gettingStarted.advice') }}</p>
    <ScreenState
      v-if="state.kind !== 'ready'"
      :state="state"
      @retry="retry()"
    />
    <i18n-t
      v-else-if="guide !== null"
      keypath="gettingStarted.guide"
      scope="global"
      tag="p"
    >
      <template #guide>
        <RouterLink
          :to="{ name: 'help-document', params: { documentId: guideId } }"
          :lang="guide.lang ?? undefined"
          >{{ guide.title }}</RouterLink
        >
      </template>
    </i18n-t>
  </div>
  <PanelSection :key="reads" heading-id="what-you-can-do" class="text">
    <template #title>{{ t('gettingStarted.listHeading') }}</template>
    <ul>
      <i18n-t keypath="gettingStarted.overview" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'overview' }">{{
            t('nav.overview')
          }}</RouterLink>
        </template>
        <template #refreshes>
          <TermTrigger
            term-id="refresh"
            :name="t('gettingStarted.terms.refreshes')"
            >{{ t('gettingStarted.terms.refreshes') }}</TermTrigger
          >
        </template>
        <template #watchlists>
          <TermTrigger
            term-id="watchlist"
            :name="t('gettingStarted.terms.watchlists')"
            >{{ t('gettingStarted.terms.watchlists') }}</TermTrigger
          >
        </template>
      </i18n-t>
      <i18n-t keypath="gettingStarted.analyze" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'analyze' }">{{
            t('nav.analyze')
          }}</RouterLink>
        </template>
        <template #ticker>
          <TermTrigger
            term-id="ticker"
            :name="t('gettingStarted.terms.ticker')"
            >{{ t('gettingStarted.terms.ticker') }}</TermTrigger
          >
        </template>
      </i18n-t>
      <i18n-t keypath="gettingStarted.watchlists" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'watchlists' }">{{
            t('nav.watchlists')
          }}</RouterLink>
        </template>
        <template #watchlists>
          <TermTrigger
            term-id="watchlist"
            :name="t('gettingStarted.terms.watchlists')"
            >{{ t('gettingStarted.terms.watchlists') }}</TermTrigger
          >
        </template>
        <template #entries>
          <TermTrigger
            term-id="entry"
            :name="t('gettingStarted.terms.entries')"
            >{{ t('gettingStarted.terms.entries') }}</TermTrigger
          >
        </template>
      </i18n-t>
      <i18n-t keypath="gettingStarted.refreshes" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'refreshes' }">{{
            t('nav.refreshes')
          }}</RouterLink>
        </template>
        <template #refresh>
          <TermTrigger
            term-id="refresh"
            :name="t('gettingStarted.terms.refresh')"
            >{{ t('gettingStarted.terms.refresh') }}</TermTrigger
          >
        </template>
      </i18n-t>
      <i18n-t keypath="gettingStarted.runs" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'runs' }">{{ t('nav.runs') }}</RouterLink>
        </template>
        <template #run>
          <TermTrigger
            term-id="analysis-run"
            :name="t('gettingStarted.terms.run')"
            >{{ t('gettingStarted.terms.run') }}</TermTrigger
          >
        </template>
      </i18n-t>
      <i18n-t keypath="gettingStarted.help" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'help' }">{{ t('nav.help') }}</RouterLink>
        </template>
      </i18n-t>
      <i18n-t keypath="gettingStarted.about" scope="global" tag="li">
        <template #screen>
          <RouterLink :to="{ name: 'about' }">{{ t('nav.about') }}</RouterLink>
        </template>
      </i18n-t>
    </ul>
  </PanelSection>
  <PanelSection
    v-if="engine.info.supportsWorkspaces.value === true"
    heading-id="sample-offer"
    class="text sample"
  >
    <template #title>{{ t('gettingStarted.sample.heading') }}</template>
    <i18n-t
      v-if="engine.workspace.active.value === 'sample'"
      keypath="gettingStarted.sample.inside"
      scope="global"
      tag="p"
    >
      <template #guide>
        <button
          type="button"
          class="link"
          :aria-controls="tryItPaneId"
          :aria-expanded="tryItDocked"
          @click="openTryIt()"
        >
          {{ t('nav.tryIt') }}
        </button>
      </template>
    </i18n-t>
    <p v-else-if="engine.workspace.sampleAvailable.value === false">
      {{ t('sample.unavailable') }}
    </p>
    <template v-else>
      <p>{{ t('gettingStarted.sample.offer') }}</p>
      <OpenSampleButton />
    </template>
  </PanelSection>
</template>

<style scoped>
button.link {
  background: none;
  border: 0;
  color: var(--color-accent);
  padding: 0;
  text-decoration-line: underline;
}

.text {
  max-inline-size: 48rem;
}

.lead {
  align-items: flex-start;
  display: flex;
  gap: var(--space-3);
}

.lead p {
  margin-block-start: 0;
}

.lead .app-icon {
  block-size: 3rem;
  inline-size: 3rem;
}
</style>
