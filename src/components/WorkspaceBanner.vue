<script setup lang="ts">
/* global Event, HTMLElement -- DOM types; src/ configures no browser globals */
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { closePanel } from '../composables/useDetailsPanel.ts';
import { trail } from '../composables/useTrail.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ConfirmDialog from './ConfirmDialog.vue';
import TermTrigger from './TermTrigger.vue';

// Shown above every screen while the sample workspace is active (D334, D456),
// the setup and failure screens included. "Back to my workspace" asks first
// and names what is discarded (D333). A screen's addresses mean nothing in the
// other workspace, so the application then drops what the screens cached and
// goes to Watchlists (D457).
const { t } = useMessages();
const engine = useEngine();
const router = useRouter();
const action = useAction();
const asking = ref(false);
const opener = ref<HTMLElement | null>(null);

function ask(event: Event): void {
  opener.value = event.currentTarget as HTMLElement;
  action.clear();
  asking.value = true;
}

async function leave(): Promise<void> {
  const result = await action.run(() => engine.workspace.leave());
  if (result?.ok !== true) return;
  asking.value = false;
  closePanel({ returnFocus: false });
  trail.value = [];
  await router.replace({ name: 'watchlists' });
}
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
    <button type="button" @click="ask($event)">
      {{ t('workspace.back') }}
    </button>
    <ConfirmDialog
      v-if="asking"
      :title="t('workspace.backTitle')"
      :confirm-label="t('workspace.back')"
      :pending-label="t('workspace.backing')"
      :pending="action.pending.value"
      :error="action.failure.value"
      :opener="opener"
      @confirm="leave()"
      @cancel="asking = false"
      @retry="leave()"
    >
      <p>{{ t('workspace.backBody') }}</p>
    </ConfirmDialog>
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
