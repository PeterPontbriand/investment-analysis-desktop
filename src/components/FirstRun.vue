<script setup lang="ts">
import { ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import ActionFailure from './ActionFailure.vue';
import { useMessages } from '../i18n/index.ts';
import IdentityForm from './IdentityForm.vue';

// The first-run screen (D448 to D451): shown once, after the engine is set up,
// when no SEC identity is in use. Saving shows what the engine stored and then
// continues; "Skip for now" continues without one. Both end on Getting started
// (D449), which the parent opens.
const emit = defineEmits<{ done: [screen: string] }>();
const { t } = useMessages();
const saved = ref(false);
const engine = useEngine();
const start = useAction();
// The sample is offered once an identity is saved, checked by default (D335,
// D450): building it needs the identity and the internet.
const wantSample = ref(true);

async function carryOn(): Promise<void> {
  if (!wantSample.value) {
    emit('done', 'getting-started');
    return;
  }
  const result = await start.run(() => engine.sample.build());
  if (result?.ok === true) emit('done', 'sample-build');
}
</script>

<template>
  <section aria-labelledby="first-run-heading">
    <h1 id="first-run-heading">{{ t('firstRun.heading') }}</h1>
    <p>{{ t('firstRun.intro') }}</p>
    <IdentityForm
      :initial="''"
      :save-label="t('identity.save')"
      @saved="saved = true"
    />
    <p v-if="!saved">{{ t('firstRun.later') }}</p>
    <label v-if="saved" class="choice">
      <input v-model="wantSample" type="checkbox" />
      {{ t('firstRun.sampleChoice') }}
    </label>
    <ActionFailure
      v-if="start.failure.value !== null"
      :error="start.failure.value"
      @retry="carryOn()"
    />
    <div class="actions">
      <button
        v-if="saved"
        type="button"
        class="primary"
        :aria-disabled="start.pending.value ? 'true' : 'false'"
        @click="carryOn()"
      >
        {{ t('firstRun.continue') }}
      </button>
      <button v-else type="button" @click="emit('done', 'getting-started')">
        {{ t('firstRun.skip') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.choice {
  display: block;
  margin-block-start: var(--space-3);
}

.actions {
  margin-block-start: var(--space-3);
}
</style>
