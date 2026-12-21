<script setup lang="ts">
import PanelSection from '../components/PanelSection.vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import type { ApiResult, GetResponse } from '../api/client.ts';
import { useEngine } from '../api/engine.ts';
import { runIdentitySource } from '../api/identitySource.ts';
import { useScreenData } from '../api/useScreenData.ts';
import DataTermsLine from '../components/DataTermsLine.vue';
import HeadlineCards from '../components/HeadlineCards.vue';
import RunExplanation from '../components/RunExplanation.vue';
import OutcomePill from '../components/OutcomePill.vue';
import RunTabs from '../components/RunTabs.vue';
import ScreenState from '../components/ScreenState.vue';
import TickerButton from '../components/TickerButton.vue';
import TermName from '../components/TermName.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { labelTerms } from '../api/labelTerms.ts';
import { mergeLicenseClasses } from '../composables/dataTerms.ts';
import { useRouteParam } from '../composables/useRouteParam.ts';
import {
  formatDate,
  formatDateOrInstant,
  formatInstant,
} from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { labelParts, registerScreen } from '../composables/useTrail.ts';
import { compareLocation, runCrumbs } from './navigation.ts';

type Overview = ApiResult<GetResponse<'/v1/runs/{analysis_run_id}/overview'>>;
type RunDocument = ApiResult<GetResponse<'/v1/runs/{analysis_run_id}'>>;
// The full document is requested beside the overview and fails on its own
// (D163): a strategy that is no longer declared can answer the overview and
// refuse the document.
type Loaded = {
  overview: Overview;
  document: { ok: true; result: RunDocument } | { ok: false; error: unknown };
};

const { t, locale } = useMessages();
const engine = useEngine();
const route = useRoute();
const runId = useRouteParam('run', 'runId');
// Where the reader came from, kept from when the screen opened: the route
// object changes before this screen goes away.
const query = route.query;

const { state, reload } = useScreenData<Loaded>(
  async (client) => {
    const path = { analysis_run_id: runId.value };
    const [overview, document] = await Promise.allSettled([
      client.get('/v1/runs/{analysis_run_id}/overview', { path }),
      client.get('/v1/runs/{analysis_run_id}', { path }),
    ]);
    if (overview.status === 'rejected') throw overview.reason;
    engine.identities.rememberRunIdentity(
      runId.value,
      overview.value.data.security_identity,
    );
    return {
      overview: overview.value,
      document:
        document.status === 'fulfilled'
          ? { ok: true, result: document.value }
          : { ok: false, error: document.reason },
    };
  },
  ['references', 'help'],
  [runId],
);

const loaded = computed(() =>
  state.value.kind === 'ready' ? state.value.data : null,
);

const fullDocument = computed(() => {
  const document = loaded.value?.document;
  return document?.ok ? document.result : null;
});

// The name the run kept, from the overview, so it shows even when the full
// document cannot be read (D293).
const companyName = computed(
  () => loaded.value?.overview.data.security_identity.instrument_name ?? null,
);

const crumbs = computed(() =>
  runCrumbs(
    {
      runs: t('nav.runs'),
      refreshes: t('nav.refreshes'),
      refreshComparison: t('compare.refreshComparison'),
    },
    {
      fromRuns: query.from === 'runs',
      refreshId: loaded.value?.overview.data.refresh_id ?? null,
      query,
    },
  ),
);

// The classes of the overview and of the full document together (D628). The
// full document can be missing (D163): then the overview's classes stand.
const dataTermClasses = computed(() =>
  loaded.value === null
    ? []
    : mergeLicenseClasses(
        loaded.value.overview.data.license_classes.document,
        fullDocument.value?.data.license_classes.document,
      ),
);

const asOfDate = computed(() =>
  fullDocument.value === null
    ? null
    : formatDateOrInstant(
        locale.value,
        fullDocument.value.data.effective_as_of,
      ),
);

// The trail's label: the run's ticker and strategy once it has loaded, the
// strategy in the language the engine served it in (D382).
registerScreen({
  label: () => {
    const overview = loaded.value?.overview;
    if (overview === undefined) return t('trail.run');
    return labelParts((values) => t('runDetail.titleNoName', values), {
      ticker: { text: overview.data.ticker, lang: null },
      strategy: {
        text: overview.data.strategy.label,
        lang: overview.contentLanguage,
      },
    });
  },
  parents: () => crumbs.value,
});
</script>

<template>
  <ScreenState v-if="state.kind !== 'ready'" :state="state" @retry="reload()" />
  <template v-else>
    <h1>
      <i18n-t
        :keypath="
          companyName === null ? 'runDetail.titleNoName' : 'runDetail.title'
        "
        scope="global"
        tag="span"
      >
        <template #name>{{ companyName }}</template>
        <template #ticker
          ><TickerButton
            :name-shown="companyName !== null"
            :source="
              runIdentitySource(
                state.data.overview.data.ticker,
                state.data.overview.data.analysis_run_id,
              )
            "
        /></template>
        <template #strategy>
          <TermTrigger
            :term-id="state.data.overview.data.strategy.term"
            :name="state.data.overview.data.strategy.label"
            ><span
              :data-term-id="
                state.data.overview.data.strategy.term ?? undefined
              "
              :lang="state.data.overview.contentLanguage ?? undefined"
              >{{ state.data.overview.data.strategy.label }}</span
            ></TermTrigger
          >
        </template>
      </i18n-t>
    </h1>
    <ul class="meta">
      <li><OutcomePill :code="state.data.overview.data.outcome" /></li>
      <li>
        {{
          t('runDetail.saved', {
            date: formatInstant(locale, state.data.overview.data.completed_at),
          })
        }}
      </li>
      <li v-if="asOfDate !== null">
        <i18n-t keypath="runDetail.asOf" scope="global" tag="span">
          <template #label
            ><TermTrigger
              :term-id="labelTerms.asOf"
              :name="t('runDetail.asOfLabel')"
              >{{ t('runDetail.asOfLabel') }}</TermTrigger
            ></template
          >
          <template #date>{{ asOfDate }}</template>
        </i18n-t>
      </li>
      <li
        v-if="
          state.data.overview.data.headline !== null &&
          state.data.overview.data.headline.period_end !== null
        "
      >
        <span :lang="state.data.overview.contentLanguage ?? undefined">{{
          state.data.overview.data.headline.period_end_label
        }}</span>
        {{ formatDate(locale, state.data.overview.data.headline.period_end) }}
      </li>
      <li v-if="state.data.overview.data.refresh_id !== null">
        <RouterLink
          :to="compareLocation(state.data.overview.data.refresh_id)"
          >{{ t('runDetail.savedByRefresh') }}</RouterLink
        >
      </li>
      <li v-else>{{ t('runDetail.savedByDirect') }}</li>
    </ul>
    <DataTermsLine :classes="dataTermClasses" />
    <div
      v-if="state.data.overview.data.headline_unavailable !== null"
      class="panel"
    >
      <TermName
        code-set="HeadlineUnavailable"
        :code="state.data.overview.data.headline_unavailable"
      />
    </div>
    <HeadlineCards
      v-else-if="state.data.overview.data.headline !== null"
      :cells="state.data.overview.data.headline.cells"
      :lang="state.data.overview.contentLanguage"
    />
    <template v-if="state.data.document.ok">
      <RunExplanation
        :explanation="state.data.document.result.data.explanation"
        :lang="state.data.document.result.contentLanguage"
      />
      <PanelSection
        v-if="state.data.document.result.data.warnings.length > 0"
        heading-id="run-warnings"
      >
        <template #title>
          <TermTrigger
            :term-id="labelTerms.warnings"
            :name="t('runDetail.warnings')"
            >{{ t('runDetail.warnings') }}</TermTrigger
          >
        </template>
        <ul :lang="state.data.document.result.contentLanguage ?? undefined">
          <li
            v-for="(warning, index) in state.data.document.result.data.warnings"
            :key="index"
          >
            {{ warning }}
          </li>
        </ul>
      </PanelSection>
      <PanelSection
        v-if="state.data.document.result.data.limitations.length > 0"
        heading-id="run-limitations"
      >
        <template #title>
          <TermTrigger
            :term-id="labelTerms.limitations"
            :name="t('runDetail.limitations')"
            >{{ t('runDetail.limitations') }}</TermTrigger
          >
        </template>
        <ul :lang="state.data.document.result.contentLanguage ?? undefined">
          <li
            v-for="(limitation, index) in state.data.document.result.data
              .limitations"
            :key="index"
          >
            {{ limitation }}
          </li>
        </ul>
      </PanelSection>
    </template>
    <ScreenState
      v-else
      :state="{ kind: 'error', error: state.data.document.error }"
      @retry="reload()"
    />
    <RunTabs
      :run-id="runId"
      :run-document="state.data.document"
      @retry="reload()"
    />
  </template>
</template>

<style scoped>
.meta {
  align-items: center;
  list-style: none;
  margin: 0 0 var(--space-3);
  padding: 0;
  color: var(--color-text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
}

.panel {
  background: var(--color-surface-raised);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  margin-block-end: var(--space-4);
  padding: var(--space-3) var(--space-4);
}
</style>
