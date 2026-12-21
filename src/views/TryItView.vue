<script setup lang="ts">
import { computed } from 'vue';
import { useEngine } from '../api/engine.ts';
import SecIdentityNotice from '../components/SecIdentityNotice.vue';
import TryItSteps from '../components/TryItSteps.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { tryItDocked } from '../composables/useTryIt.ts';
import { formatDate } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';

// The Try it guide (D338, D459, D466, D467): six steps in the application's own
// words, each linking the screen it describes. The first four work offline; the
// last two add and refresh an entry, which need the SEC identity and the
// internet, so the identity notice shows at the top when none is set. Every
// analysis term is a trigger into the engine's help, so nothing of the
// engine's is copied. It names no company, number or data source and keeps no
// tick marks. Following a step's link keeps the steps open beside the screens. It says the sample is a snapshot, from the date the engine gives.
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
    <TryItSteps @follow="tryItDocked = true" />
  </div>
</template>

<style scoped>
.text {
  max-inline-size: 48rem;
}
</style>
