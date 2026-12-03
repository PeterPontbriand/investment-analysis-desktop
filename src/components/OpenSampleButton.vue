<script setup lang="ts">
/* global Event, HTMLElement -- DOM types; src/ configures no browser globals */
import { computed, ref, useId } from 'vue';
import { useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { closePanel } from '../composables/useDetailsPanel.ts';
import { trail } from '../composables/useTrail.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ConfirmDialog from './ConfirmDialog.vue';

// "Open sample workspace" (D333, D336, D457, D465, SW8): always from a fresh copy
// of the sample the engine ships, so it asks first and says what that means.
// Opening while the sample is already open starts it again and discards what
// was added. The engine refuses while a refresh runs, so the button says so
// beforehand when it knows, and it is off when the engine's sample is missing.
const { t } = useMessages();
const engine = useEngine();
const router = useRouter();
const action = useAction();
const asking = ref(false);
const opener = ref<HTMLElement | null>(null);
const noteId = useId();

const reset = computed(() => engine.workspace.active.value === 'sample');
const busy = computed(() => engine.follower.running.value);
const unavailable = computed(
  () => engine.workspace.sampleAvailable.value === false,
);

function ask(event: Event): void {
  if (busy.value || unavailable.value) return;
  opener.value = event.currentTarget as HTMLElement;
  action.clear();
  asking.value = true;
}

async function open(): Promise<void> {
  const result = await action.run(() => engine.workspace.open());
  if (result?.ok !== true) return;
  asking.value = false;
  closePanel({ returnFocus: false });
  trail.value = [];
  await router.replace({ name: 'getting-started' });
}
</script>

<template>
  <button
    type="button"
    :aria-disabled="busy || unavailable ? 'true' : 'false'"
    :aria-describedby="busy ? noteId : undefined"
    @click="ask($event)"
  >
    {{ t('workspace.open') }}
  </button>
  <p v-if="busy" :id="noteId" class="note">{{ t('workspace.busy') }}</p>
  <ConfirmDialog
    v-if="asking"
    :title="t(reset ? 'workspace.resetTitle' : 'workspace.openTitle')"
    :confirm-label="t('workspace.open')"
    :pending-label="t('workspace.opening')"
    :pending="action.pending.value"
    :error="action.failure.value"
    :opener="opener"
    @confirm="open()"
    @cancel="asking = false"
    @retry="open()"
  >
    <p>{{ t(reset ? 'workspace.resetBody' : 'workspace.openBody') }}</p>
  </ConfirmDialog>
</template>

<style scoped>
.note {
  color: var(--color-text-secondary);
  margin-block: var(--space-1) 0;
}
</style>
