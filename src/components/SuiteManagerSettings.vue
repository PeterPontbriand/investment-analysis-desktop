<script setup lang="ts">
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import PanelSection from './PanelSection.vue';

// The way to the Suite Manager, which holds the Engine's other settings. When it
// is not found, its download page opens (D551).
const { t } = useMessages();
const engine = useEngine();
const opening = useAction();

const open = () => opening.run(() => engine.openInstaller());
</script>

<template>
  <PanelSection heading-id="suite-manager-heading">
    <template #title>{{ t('suiteManager.heading') }}</template>
    <p>{{ t('suiteManager.text') }}</p>
    <ActionFailure
      v-if="opening.failure.value !== null"
      :error="opening.failure.value"
      @retry="open()"
    />
    <button type="button" class="open-manager" @click="open()">
      {{ t('suiteManager.open') }}
    </button>
  </PanelSection>
</template>
