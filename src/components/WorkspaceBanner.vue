<script setup lang="ts">
import { useEngine } from '../api/engine.ts';
import { useMessages } from '../i18n/index.ts';
import LeaveSampleButton from './LeaveSampleButton.vue';
import TermTrigger from './TermTrigger.vue';

// Shown above every screen while the sample workspace is active (D334, D456),
// the setup and failure screens included.
const { t } = useMessages();
const engine = useEngine();
</script>

<template>
  <div
    v-if="engine.workspace.active.value === 'sample'"
    class="workspace-banner"
    role="region"
    :aria-label="t('workspace.sampleName')"
  >
    <i18n-t keypath="workspace.banner" scope="global" tag="p">
      <template #workspace>
        <TermTrigger
          term-id="sample-workspace"
          :name="t('workspace.sampleName')"
          >{{ t('workspace.sampleName') }}</TermTrigger
        >
      </template>
    </i18n-t>
    <LeaveSampleButton />
  </div>
</template>

<style scoped>
.workspace-banner {
  align-items: center;
  background: var(--color-caution-bg);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  color: var(--color-caution);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  justify-content: space-between;
  margin-block-end: var(--space-2);
  padding: var(--space-2) var(--space-3);
}

p {
  margin: 0;
}
</style>
