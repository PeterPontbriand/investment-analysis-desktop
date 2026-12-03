<script setup lang="ts">
/* global HTMLElement -- the browser's DOM type; src/ configures no browser globals */
import { computed, onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import type { Backup, DatabaseUpgrade } from '../api/database.ts';
import { useAction } from '../composables/useAction.ts';
import { formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';

// The one-time update of the saved data (D475, D476): shown in place of every
// screen while the engine says the data needs it, because every other screen
// would fail. The engine makes and checks a backup first and changes nothing if
// that fails. There is no skip; the only other action is closing the window.
const emit = defineEmits<{ done: [] }>();
const { t, locale } = useMessages();
const engine = useEngine();
const update = useAction();
const restore = useAction();
const result = ref<DatabaseUpgrade | null>(null);
// The backup made before a failed update, offered for restoring (D476).
const lastBackup = ref<Backup | null>(null);
const heading = ref<HTMLElement | null>(null);

const madeAt = computed(() =>
  result.value?.backup
    ? formatInstant(locale.value, result.value.backup.created_at)
    : null,
);

onMounted(() => heading.value?.focus());

async function run(): Promise<void> {
  lastBackup.value = null;
  const outcome = await update.run(() => engine.database.upgrade());
  if (outcome === null) return;
  if (outcome.ok) {
    result.value = outcome.value;
    return;
  }
  try {
    const backups = await engine.database.loadBackups();
    lastBackup.value =
      backups.find((backup) => backup.kind === 'before_upgrade') ?? null;
  } catch {
    // Without the list there is nothing to offer; the failure still shows.
  }
}

async function restoreLast(): Promise<void> {
  const backup = lastBackup.value;
  if (backup === null) return;
  const outcome = await restore.run(() => engine.database.restore(backup.id));
  if (outcome?.ok !== true) return;
  lastBackup.value = null;
  update.clear();
}
</script>

<template>
  <section aria-labelledby="upgrade-heading">
    <h1 id="upgrade-heading" ref="heading" tabindex="-1">
      {{ t('dataCare.upgrade.title') }}
    </h1>
    <template v-if="result !== null">
      <p>{{ t('dataCare.upgrade.done') }}</p>
      <p v-if="madeAt !== null">
        {{ t('dataCare.upgrade.backupMade', { time: madeAt }) }}
      </p>
      <button type="button" @click="emit('done')">
        {{ t('dataCare.upgrade.continue') }}
      </button>
    </template>
    <template v-else>
      <p>{{ t('dataCare.upgrade.intro') }}</p>
      <p v-if="update.pending.value" role="status">
        {{ t('dataCare.upgrade.running') }}
      </p>
      <div v-if="update.failure.value !== null" role="alert">
        <ActionFailure :error="update.failure.value" @retry="run()" />
      </div>
      <div v-if="restore.failure.value !== null" role="alert">
        <ActionFailure :error="restore.failure.value" />
      </div>
      <div class="buttons">
        <button
          type="button"
          :aria-disabled="update.pending.value ? 'true' : 'false'"
          @click="run()"
        >
          {{ t('dataCare.upgrade.button') }}
        </button>
        <button
          v-if="lastBackup !== null"
          type="button"
          :aria-disabled="restore.pending.value ? 'true' : 'false'"
          @click="restoreLast()"
        >
          {{
            restore.pending.value
              ? t('dataCare.upgrade.restoring')
              : t('dataCare.upgrade.restoreLatest')
          }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.buttons {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
