<script setup lang="ts">
import { computed, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useMessages } from '../i18n/index.ts';
import IdentityForm from './IdentityForm.vue';

// The first-run screen (D448 to D452, D465): shown once, after the engine is set
// up, when no SEC identity is in use. Saving shows what the engine stored and
// then continues; "Skip for now" continues without one. Both end on Getting
// started (D449), which the parent opens and which offers the sample.
const emit = defineEmits<{ done: [screen: string] }>();
const { t } = useMessages();
const engine = useEngine();
const saved = ref(false);
// Backups kept through a removal of all data (D493, D497).
const hasBackups = computed(
  () => (engine.database.backups.value?.length ?? 0) > 0,
);
</script>

<template>
  <section aria-labelledby="first-run-heading">
    <h1 id="first-run-heading">{{ t('firstRun.heading') }}</h1>
    <p>{{ t('firstRun.intro') }}</p>
    <p v-if="hasBackups">{{ t('firstRun.backupsKept') }}</p>
    <IdentityForm
      initial-name=""
      initial-email=""
      :save-label="t('identity.save')"
      @saved="saved = true"
    />
    <p v-if="!saved">{{ t('firstRun.later') }}</p>
    <div class="actions">
      <button
        v-if="saved"
        type="button"
        class="primary"
        @click="emit('done', 'getting-started')"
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
.actions {
  margin-block-start: var(--space-3);
}
</style>
