<script setup lang="ts">
import PanelSection from './PanelSection.vue';
import { computed, onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { formatDate } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import LeaveSampleButton from './LeaveSampleButton.vue';
import OpenSampleButton from './OpenSampleButton.vue';

// The sample workspace's controls in Settings (D336, D464): open it and go back
// to the own workspace. The sample ships inside the engine, which owns it; this
// only asks and shows whether it can be opened and when it was prepared.
const { t, locale } = useMessages();
const engine = useEngine();
const loadFailure = ref<unknown>(null);

const active = engine.workspace.active;
const current = engine.workspace.current;
const available = engine.workspace.sampleAvailable;
const preparedOn = computed(() =>
  engine.workspace.builtOn.value === null
    ? null
    : formatDate(locale.value, engine.workspace.builtOn.value),
);

onMounted(async () => {
  try {
    await engine.workspace.load();
  } catch (error) {
    loadFailure.value = error;
  }
});
</script>

<template>
  <PanelSection heading-id="sample-heading">
    <template #title>{{ t('sample.heading') }}</template>
    <p>{{ t('sample.intro') }}</p>
    <ActionFailure
      v-if="loadFailure !== null"
      :error="loadFailure"
      @retry="engine.workspace.load()"
    />
    <p v-else-if="current === null">{{ t('common.loading') }}</p>
    <p v-else-if="current === false">{{ t('sample.needsUpdate') }}</p>
    <template v-else>
      <p v-if="available === false">{{ t('sample.unavailable') }}</p>
      <p v-else-if="preparedOn !== null">
        {{ t('sample.preparedOn', { date: preparedOn }) }}
      </p>
      <div class="buttons">
        <OpenSampleButton />
        <LeaveSampleButton v-if="active === 'sample'" />
      </div>
    </template>
  </PanelSection>
</template>

<style scoped>
.buttons {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
