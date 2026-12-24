<script setup lang="ts">
import { computed, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useScreenData } from '../api/useScreenData.ts';
import RefreshNowNote from '../components/RefreshNowNote.vue';
import ScreenState from '../components/ScreenState.vue';
import SecIdentityNotice from '../components/SecIdentityNotice.vue';
import {
  useRefreshStart,
  type RefreshNote,
} from '../composables/useRefreshStart.ts';
import { useMessages } from '../i18n/index.ts';
import { registerScreen } from '../composables/useTrail.ts';
import { asOfTarget, tickersTarget } from '../selection/problems.ts';
import StrategyChooser from '../selection/StrategyChooser.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { termDefinitionId } from '../components/termDefinitionId.ts';
import { labelTerms } from '../api/labelTerms.ts';
import { singleTickerProblem, splitTickers } from '../selection/tickers.ts';
import {
  isFieldFailure,
  useStrategySelection,
} from '../selection/useStrategySelection.ts';

// Analyze a ticker (D206, D207, D266 to D273): one ticker, one shared as-of
// date and the strategies to analyze it under. The chosen strategies run as
// one refresh of entries that belong to no watchlist, one entry for each, in
// the engine's strategy order.
const { t } = useMessages();
const engine = useEngine();
const refreshStart = useRefreshStart();

const { state, reload } = useScreenData(
  async () => ({ strategies: await engine.terms.strategies() }),
  ['strategies', 'references', 'help'],
);

const strategies = computed(() =>
  state.value.kind === 'ready' ? state.value.data.strategies : [],
);

const form = useStrategySelection({
  strategies: () => strategies.value,
  ownLabel: (target) =>
    target === tickersTarget
      ? t('analyze.ticker')
      : target === asOfTarget
        ? t('analyze.asOf')
        : undefined,
  strategyRequired: () => t('analyze.errors.strategyRequired'),
});
const { base, formElement, asOf, chosen, expanded, values, problems, forms } =
  form;

const tickerText = ref('');

const blocked = computed(
  () => refreshStart.pending.value || refreshStart.running.value,
);

// A failure the fields show is not shown again beside the button (D272).
const note: RefreshNote = {
  refused: refreshStart.refused,
  running: refreshStart.running,
  runningId: refreshStart.runningId,
  failure: computed(() =>
    isFieldFailure(refreshStart.failure.value)
      ? null
      : refreshStart.failure.value,
  ),
};

async function submit(): Promise<void> {
  if (blocked.value || state.value.kind !== 'ready') return;
  form.clearProblems();
  refreshStart.clear();
  const chosenList = form.chosenStrategies();
  const tickers = splitTickers(tickerText.value);
  const wrong = singleTickerProblem(tickerText.value);
  const own =
    wrong === 'none'
      ? [form.problem(t('analyze.errors.tickerRequired'), tickersTarget)]
      : wrong === 'several'
        ? [form.problem(t('analyze.errors.oneTicker'), tickersTarget)]
        : [];
  if (await form.stopIfInvalid(chosenList, own)) return;
  const ticker = tickers[0];
  if (ticker === undefined) return;
  const failure = await refreshStart.startEntries(
    chosenList.map((strategy) => ({
      ticker,
      method_id: strategy.method,
      selection: form.selectionOf(strategy),
    })),
  );
  if (isFieldFailure(failure))
    await form.placeFailure(failure, chosenList, 'refreshEntries');
}

// Cancel puts every field back as it was when the screen opened.
function cancel(): void {
  tickerText.value = '';
  form.reset();
}

const aboveButton = form.aboveButton;
const describe = form.describe;
const messagesAt = (target: string) => form.messagesAt(target);

// The trail's label for this screen (D382); it has no screen above it.
registerScreen({ label: () => t('nav.analyze'), parents: () => [] });
</script>

<template>
  <h1>{{ t('analyze.heading') }}</h1>
  <SecIdentityNotice />
  <ScreenState v-if="state.kind !== 'ready'" :state="state" @retry="reload()" />
  <form
    v-else
    ref="formElement"
    class="analyze-form panel"
    novalidate
    @submit.prevent="submit()"
  >
    <div class="intro">
      <i18n-t keypath="analyze.intro" scope="global" tag="p">
        <template #ticker>
          <TermTrigger term-id="ticker" :name="t('analyze.terms.ticker')">{{
            t('analyze.terms.ticker')
          }}</TermTrigger>
        </template>
        <template #strategies>
          <TermTrigger
            term-id="analysis-strategy"
            :name="t('analyze.terms.strategies')"
            >{{ t('analyze.terms.strategies') }}</TermTrigger
          >
        </template>
        <template #run>
          <TermTrigger term-id="analysis-run" :name="t('analyze.terms.run')">{{
            t('analyze.terms.run')
          }}</TermTrigger>
        </template>
      </i18n-t>
      <i18n-t keypath="analyze.several" scope="global" tag="p">
        <template #screen>
          <RouterLink :to="{ name: 'watchlists' }">{{
            t('nav.watchlists')
          }}</RouterLink>
        </template>
      </i18n-t>
    </div>
    <div class="field">
      <div class="label-line">
        <label :for="`${base}-ticker`"
          >{{ t('analyze.ticker')
          }}<span class="required-mark" aria-hidden="true"> *</span></label
        >
        <TermTrigger
          kind="help"
          :term-id="labelTerms.ticker"
          :name="t('analyze.ticker')"
          :control="`${base}-ticker`"
        />
      </div>
      <input
        :id="`${base}-ticker`"
        v-model="tickerText"
        type="text"
        autocomplete="off"
        :data-target="tickersTarget"
        aria-required="true"
        :aria-invalid="describe(tickersTarget) ? 'true' : undefined"
        :aria-describedby="
          [
            describe(tickersTarget),
            `${base}-ticker-hint`,
            termDefinitionId(`${base}-ticker`),
          ]
            .filter(Boolean)
            .join(' ')
        "
      />
      <p :id="`${base}-ticker-hint`" class="hint">
        {{ t('analyze.tickerHint') }}
      </p>
      <p
        v-for="problem in messagesAt(tickersTarget)"
        :id="problem.id"
        :key="problem.id"
        class="field-message"
      >
        {{ problem.text }}
      </p>
    </div>
    <div class="field">
      <div class="label-line">
        <label :for="`${base}-as-of`">{{ t('analyze.asOf') }}</label>
        <TermTrigger
          kind="help"
          :term-id="labelTerms.asOf"
          :name="t('analyze.asOf')"
          :control="`${base}-as-of`"
        />
      </div>
      <input
        :id="`${base}-as-of`"
        v-model="asOf"
        type="date"
        max="9999-12-31"
        :data-target="asOfTarget"
        :aria-invalid="describe(asOfTarget) ? 'true' : undefined"
        :aria-describedby="
          [
            describe(asOfTarget),
            `${base}-as-of-hint`,
            termDefinitionId(`${base}-as-of`),
          ]
            .filter(Boolean)
            .join(' ')
        "
      />
      <p :id="`${base}-as-of-hint`" class="hint">
        {{ t('analyze.asOfHint') }}
      </p>
      <p
        v-for="problem in messagesAt(asOfTarget)"
        :id="problem.id"
        :key="problem.id"
        class="field-message"
      >
        {{ problem.text }}
      </p>
    </div>
    <StrategyChooser
      :strategies="strategies"
      :forms="forms"
      :chosen="chosen"
      :expanded="expanded"
      :values="values"
      :problems="problems"
      @choose="form.choose"
      @toggle="form.toggle"
      @update="form.update"
      @retry="form.selectionForms.load"
    />
    <p class="hint">{{ t('analyze.requiredNote') }}</p>
    <p
      v-for="problem in aboveButton"
      :id="problem.id"
      :key="problem.id"
      class="field-message"
    >
      {{ problem.text }}
    </p>
    <div class="actions">
      <RefreshNowNote :refresh="note" />
      <button
        type="submit"
        class="primary"
        :aria-disabled="blocked ? 'true' : 'false'"
      >
        {{
          refreshStart.pending.value
            ? t('actions.starting')
            : t('analyze.analyze')
        }}
      </button>
      <button type="button" @click="cancel()">
        {{ t('actions.cancel') }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.analyze-form {
  display: grid;
  gap: var(--space-4);
  max-inline-size: 40rem;
}

.intro p {
  margin-block: 0 var(--space-2);
}

.field {
  display: grid;
  gap: var(--space-1);
  justify-items: start;
}

.hint {
  color: var(--color-text-secondary);
  font-size: var(--font-size-small);
  margin: 0;
}

.field-message {
  color: var(--color-negative);
  margin: 0;
}

.actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  justify-content: flex-end;
}
</style>
