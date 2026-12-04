<script setup lang="ts">
/* global Event, HTMLElement -- DOM types; src/ configures no browser globals */
import { computed, onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import ActionFailure from '../components/ActionFailure.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import DataSettings from '../components/DataSettings.vue';
import IdentityForm from '../components/IdentityForm.vue';
import SampleSettings from '../components/SampleSettings.vue';
import TermTrigger from '../components/TermTrigger.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { useMessages } from '../i18n/index.ts';

// Settings (D336, D453): the SEC identity here, and the sample workspace's
// controls in a later part. The identity is read from the engine each time the
// screen opens, so a change made elsewhere shows.
const { t } = useMessages();
const engine = useEngine();
const supported = computed(() => engine.info.supportsWorkspaces.value);
const document = engine.secIdentity.document;
const loadFailure = ref<unknown>(null);
const removal = useAction();
const asking = ref(false);
const opener = ref<HTMLElement | null>(null);
// The form is made again after a removal, so it shows the empty field.
const formKey = ref(0);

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

function ask(event: Event): void {
  opener.value = event.currentTarget as HTMLElement;
  removal.clear();
  asking.value = true;
}

async function remove(): Promise<void> {
  const result = await removal.run(() => engine.secIdentity.clear());
  if (result?.ok !== true) return;
  asking.value = false;
  formKey.value += 1;
}

registerScreen({ label: () => t('nav.settings'), parents: () => [] });
</script>

<template>
  <h1>{{ t('nav.settings') }}</h1>
  <section class="settings-section" aria-labelledby="identity-heading">
    <h2 id="identity-heading">{{ t('identity.heading') }}</h2>
    <ActionFailure
      v-if="loadFailure !== null"
      :error="loadFailure"
      @retry="read()"
    />
    <p v-else-if="supported === false">{{ t('identity.unsupported') }}</p>
    <p v-else-if="document === null">{{ t('common.loading') }}</p>
    <template v-else>
      <IdentityForm
        :key="formKey"
        :initial="document.identity ?? ''"
        :save-label="t('identity.save')"
      />
      <p>
        <TermTrigger
          term-id="sec-identity-source"
          :name="t('identity.sourceTerm')"
          >{{ t('identity.sourceLabel') }}</TermTrigger
        >: {{ t(`identity.source.${document.source}`) }}
      </p>
      <button
        v-if="document.source === 'stored'"
        type="button"
        @click="ask($event)"
      >
        {{ t('identity.remove') }}
      </button>
    </template>
    <ConfirmDialog
      v-if="asking"
      :title="t('identity.removeTitle')"
      :confirm-label="t('identity.remove')"
      :pending-label="t('identity.removing')"
      :pending="removal.pending.value"
      :error="removal.failure.value"
      :opener="opener"
      @confirm="remove()"
      @cancel="asking = false"
      @retry="remove()"
    >
      <p>{{ t('identity.removeBody') }}</p>
    </ConfirmDialog>
  </section>
  <SampleSettings v-if="supported === true" class="settings-section" />
  <DataSettings class="settings-section" />
</template>

<style scoped>
/* Each part of Settings is its own panel, so the screen reads as separate
   groups of controls rather than one run of text. */
.settings-section {
  background: var(--color-surface-raised);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  margin-block-end: var(--space-6);
  padding: var(--space-4) var(--space-6);
}

.settings-section :deep(h2) {
  margin-block-start: 0;
}
</style>
