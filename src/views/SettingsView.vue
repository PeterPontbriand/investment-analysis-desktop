<script setup lang="ts">
import PanelSection from '../components/PanelSection.vue';
import { computed, onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import AppearanceSettings from '../components/AppearanceSettings.vue';
import ActionFailure from '../components/ActionFailure.vue';
import DataSettings from '../components/DataSettings.vue';
import EngineSettings from '../components/EngineSettings.vue';
import IdentityForm from '../components/IdentityForm.vue';
import SampleSettings from '../components/SampleSettings.vue';
import SettingsGroup from '../components/SettingsGroup.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { useMessages } from '../i18n/index.ts';

// Settings (D336, D453): the Desktop's own settings (D605), then the Engine's:
// the SEC identity, the sample workspace's controls, the care of the user's
// data, and the Engine panel (D580) when the engine is the shared service. The identity is the name and the email of the
// engine's user (D516). It is read from the engine each time the screen opens,
// so a change made elsewhere shows.
const { t } = useMessages();
const engine = useEngine();
const supported = computed(() => engine.info.supportsWorkspaces.value);
const document = engine.secIdentity.document;
const loadFailure = ref<unknown>(null);

async function read(): Promise<void> {
  loadFailure.value = null;
  try {
    await engine.info.load();
    if (supported.value === true) await engine.secIdentity.load();
  } catch (error) {
    loadFailure.value = error;
  }
}
onMounted(() => void read());

registerScreen({ label: () => t('nav.settings'), parents: () => [] });
</script>

<template>
  <h1>{{ t('nav.settings') }}</h1>
  <SettingsGroup heading-id="desktop-settings-heading">
    <template #title>{{ t('settings.desktop') }}</template>
    <AppearanceSettings />
  </SettingsGroup>
  <SettingsGroup heading-id="engine-settings-heading">
    <template #title>{{ t('settings.engine') }}</template>
    <PanelSection heading-id="identity-heading">
      <template #title>{{ t('identity.heading') }}</template>
      <ActionFailure
        v-if="loadFailure !== null"
        :error="loadFailure"
        @retry="read()"
      />
      <p v-else-if="supported === false">{{ t('identity.unsupported') }}</p>
      <p v-else-if="document === null">{{ t('common.loading') }}</p>
      <IdentityForm
        v-else
        :initial-name="document.name ?? ''"
        :initial-email="document.email ?? ''"
        :save-label="t('identity.save')"
      />
    </PanelSection>
    <SampleSettings v-if="supported === true" />
    <DataSettings />
    <EngineSettings v-if="engine.care !== null && engine.keepsRunning.value" />
  </SettingsGroup>
</template>
