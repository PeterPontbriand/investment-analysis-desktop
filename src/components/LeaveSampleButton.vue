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

// "Back to my workspace" (D333, D457): asks first and names what is discarded.
// A screen's addresses mean nothing in the other workspace, so the application
// then drops what the screens cached and goes to Watchlists.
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
  <button type="button" @click="ask($event)">{{ t('workspace.back') }}</button>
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
</template>
