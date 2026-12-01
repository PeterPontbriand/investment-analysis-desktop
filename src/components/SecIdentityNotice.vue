<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useMessages } from '../i18n/index.ts';

// Shown where a refresh can be started when the engine has no SEC identity
// (D205, D257). It reads the application-wide copy of the engine information.
const engine = useEngine();
const { t } = useMessages();
onMounted(() => {
  void engine.info.load().catch(() => {});
});
// The engine's identity answer wins once it is known, so the notice clears
// when one is saved, with no restart (D454, SI9); an engine without the
// operation is read from its information.
const configured = computed(
  () =>
    engine.secIdentity.configured.value ??
    engine.info.secIdentityConfigured.value,
);
</script>

<template>
  <p v-if="configured === false" class="notice">
    {{ t('refresh.secIdentity') }}
    <RouterLink
      v-if="engine.info.supportsWorkspaces.value === true"
      :to="{ name: 'settings' }"
      >{{ t('refresh.openSettings') }}</RouterLink
    >
  </p>
</template>

<style scoped>
.notice {
  background: var(--color-caution-bg);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  color: var(--color-caution);
  margin-block: var(--space-2);
  padding: var(--space-2) var(--space-3);
}
</style>
