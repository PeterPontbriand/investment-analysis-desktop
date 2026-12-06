<script setup lang="ts">
/* global Event, HTMLElement -- DOM types; src/ configures no browser globals */
import PanelSection from './PanelSection.vue';
import { computed, onMounted, ref, useId } from 'vue';
import { useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import type { Backup } from '../api/database.ts';
import { closePanel } from '../composables/useDetailsPanel.ts';
import { useAction } from '../composables/useAction.ts';
import { trail } from '../composables/useTrail.ts';
import { formatInstant, formatSize } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import { clearFirstRunDismissed } from '../preferences.ts';
import ActionFailure from './ActionFailure.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import LeaveSampleButton from './LeaveSampleButton.vue';

// "Your data" in Settings (D479 to D483): the backups the engine keeps of the
// user's data, restoring one, and removing all data. The application only asks
// and shows the engine's answers; it never sees a file, a path or an id.
const { t, locale } = useMessages();
const engine = useEngine();
const router = useRouter();
const loadFailure = ref<unknown>(null);
const making = useAction();
const asked = useAction();
const mode = ref<'delete' | 'restore' | 'erase' | null>(null);
const target = ref<Backup | null>(null);
const opener = ref<HTMLElement | null>(null);
const understood = ref(false);
const alsoDelete = ref(false);
const understoodBackups = ref(false);
const busyNoteId = useId();

const supported = engine.database.supported;
const backups = engine.database.backups;
const sampleOpen = computed(() => engine.workspace.active.value === 'sample');
const busy = computed(() => engine.follower.running.value);

function timeOf(backup: Backup): string {
  return formatInstant(locale.value, backup.created_at);
}

async function load(): Promise<void> {
  loadFailure.value = null;
  try {
    await engine.database.load();
    if (engine.database.supported.value === true)
      await engine.database.loadBackups();
  } catch (error) {
    loadFailure.value = error;
  }
}
onMounted(() => void load());

async function make(): Promise<void> {
  if (busy.value) return;
  await making.run(() => engine.database.makeBackup());
}

function ask(
  event: Event,
  next: 'delete' | 'restore' | 'erase',
  backup: Backup | null,
): void {
  if (next !== 'delete' && busy.value) return;
  opener.value = event.currentTarget as HTMLElement;
  asked.clear();
  understood.value = false;
  alsoDelete.value = false;
  understoodBackups.value = false;
  target.value = backup;
  mode.value = next;
}

function close(): void {
  mode.value = null;
  target.value = null;
}

// After the data changes under the screens, nothing they show can be trusted:
// the open panel and the trail go, and a fixed screen is shown (D457, D481).
async function leaveScreens(name: string): Promise<void> {
  closePanel({ returnFocus: false });
  trail.value = [];
  await router.replace({ name });
}

async function confirm(): Promise<void> {
  const backup = target.value;
  if (mode.value === 'delete' && backup !== null) {
    const result = await asked.run(() =>
      engine.database.deleteBackup(backup.id),
    );
    if (result?.ok === true) close();
    return;
  }
  if (mode.value === 'restore' && backup !== null) {
    const result = await asked.run(() => engine.database.restore(backup.id));
    if (result?.ok !== true) {
      // A backup that is gone, or a list that changed: show what is there now.
      void engine.database.loadBackups().catch(() => {});
      return;
    }
    close();
    // Data from an older version goes to the update screen, which App shows.
    if (!engine.database.upgradeNeeded.value) {
      void engine.database.loadBackups().catch(() => {});
      await leaveScreens('watchlists');
    }
    return;
  }
  if (mode.value === 'erase') {
    const result = await asked.run(() =>
      engine.database.erase(alsoDelete.value),
    );
    if (result?.ok !== true) return;
    clearFirstRunDismissed();
    close();
    await leaveScreens('getting-started');
  }
}

// The backups can only be deleted along with the data after a second, explicit
// confirmation (D492).
const hasBackups = computed(() => (backups.value?.length ?? 0) > 0);
const confirmBlocked = computed(
  () =>
    mode.value === 'erase' &&
    (!understood.value || (alsoDelete.value && !understoodBackups.value)),
);

const dialogTitle = computed(() => {
  const backup = target.value;
  if (mode.value === 'delete') return t('dataCare.backups.deleteTitle');
  if (mode.value === 'restore' && backup !== null)
    return t('dataCare.backups.restoreTitle', { time: timeOf(backup) });
  return t('dataCare.erase.title');
});
const confirmLabel = computed(() =>
  mode.value === 'delete'
    ? t('dataCare.backups.delete')
    : mode.value === 'restore'
      ? t('dataCare.backups.restore')
      : t('dataCare.erase.confirm'),
);
const pendingLabel = computed(() =>
  mode.value === 'delete'
    ? t('dataCare.backups.deleting')
    : mode.value === 'restore'
      ? t('dataCare.backups.restoring')
      : t('dataCare.erase.erasing'),
);
</script>

<template>
  <PanelSection heading-id="data-heading">
    <template #title>{{ t('dataCare.heading') }}</template>
    <p>{{ t('dataCare.intro') }}</p>
    <ActionFailure
      v-if="loadFailure !== null"
      :error="loadFailure"
      @retry="load()"
    />
    <p v-else-if="supported === false">{{ t('dataCare.unsupported') }}</p>
    <template v-else-if="sampleOpen">
      <p>{{ t('dataCare.sampleOpen') }}</p>
      <LeaveSampleButton />
    </template>
    <p v-else-if="supported === null || backups === null">
      {{ t('common.loading') }}
    </p>
    <template v-else>
      <h3>{{ t('dataCare.backups.heading') }}</h3>
      <p>{{ t('dataCare.backups.storage') }}</p>
      <p>{{ t('dataCare.backups.pruning') }}</p>
      <p v-if="backups.length === 0">{{ t('dataCare.backups.none') }}</p>
      <ul v-else class="backups">
        <li v-for="backup in backups" :key="backup.id">
          <span class="when">{{ timeOf(backup) }}</span>
          <span>{{ t(`dataCare.backups.kind.${backup.kind}`) }}</span>
          <span>{{ formatSize(locale, backup.size_bytes) }}</span>
          <button
            type="button"
            :aria-disabled="busy ? 'true' : 'false'"
            :aria-describedby="busy ? busyNoteId : undefined"
            @click="ask($event, 'restore', backup)"
          >
            {{ t('dataCare.backups.restore') }}
          </button>
          <button type="button" @click="ask($event, 'delete', backup)">
            {{ t('dataCare.backups.delete') }}
          </button>
        </li>
      </ul>
      <p v-if="busy" :id="busyNoteId" class="note">
        {{ t('dataCare.backups.busy') }}
      </p>
      <div v-if="making.failure.value !== null" role="alert">
        <ActionFailure :error="making.failure.value" @retry="make()" />
      </div>
      <button
        type="button"
        :aria-disabled="making.pending.value || busy ? 'true' : 'false'"
        @click="make()"
      >
        {{
          making.pending.value
            ? t('dataCare.backups.making')
            : t('dataCare.backups.make')
        }}
      </button>
      <h3 class="erase">{{ t('dataCare.erase.heading') }}</h3>
      <p>{{ t('dataCare.erase.intro') }}</p>
      <button
        type="button"
        :aria-disabled="busy ? 'true' : 'false'"
        :aria-describedby="busy ? busyNoteId : undefined"
        @click="ask($event, 'erase', null)"
      >
        {{ t('dataCare.erase.button') }}
      </button>
    </template>
    <ConfirmDialog
      v-if="mode !== null"
      :title="dialogTitle"
      :confirm-label="confirmLabel"
      :pending-label="pendingLabel"
      :pending="asked.pending.value"
      :confirm-disabled="confirmBlocked"
      :error="asked.failure.value"
      :opener="opener"
      @confirm="confirm()"
      @cancel="close()"
      @retry="confirm()"
    >
      <p v-if="mode === 'delete' && target !== null">
        {{ t('dataCare.backups.deleteBody', { time: timeOf(target) }) }}
      </p>
      <p v-else-if="mode === 'restore' && target !== null">
        {{ t('dataCare.backups.restoreBody', { time: timeOf(target) }) }}
      </p>
      <template v-else>
        <p>{{ t('dataCare.erase.body') }}</p>
        <ul>
          <li>{{ t('dataCare.erase.item.watchlists') }}</li>
          <li>{{ t('dataCare.erase.item.refreshed') }}</li>
          <li>{{ t('dataCare.erase.item.identity') }}</li>
          <li>{{ t('dataCare.erase.item.sample') }}</li>
          <li v-if="alsoDelete">{{ t('dataCare.erase.item.backups') }}</li>
        </ul>
        <p v-if="hasBackups && !alsoDelete">
          {{ t('dataCare.erase.kept') }}
        </p>
        <p>{{ t('dataCare.erase.outside') }}</p>
        <p>
          <strong>{{ t('dataCare.erase.undone') }}</strong>
        </p>
        <label class="check">
          <input v-model="understood" type="checkbox" />
          {{ t('dataCare.erase.check') }}
        </label>
        <label v-if="hasBackups" class="check">
          <input
            v-model="alsoDelete"
            type="checkbox"
            @change="understoodBackups = false"
          />
          {{ t('dataCare.erase.alsoDelete') }}
        </label>
        <label v-if="alsoDelete" class="check">
          <input v-model="understoodBackups" type="checkbox" />
          {{ t('dataCare.erase.checkBackups') }}
        </label>
      </template>
    </ConfirmDialog>
  </PanelSection>
</template>

<style scoped>
.backups {
  list-style: none;
  margin: 0 0 var(--space-3);
  padding: 0;
}

.backups li {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
  margin-block-end: var(--space-2);
}

.erase {
  border-block-start: var(--border-width) solid var(--color-border);
  margin-block-start: var(--space-6);
  padding-block-start: var(--space-4);
}

.check {
  align-items: baseline;
  display: flex;
  gap: var(--space-2);
  margin-block-end: var(--space-2);
}

.when {
  font-weight: var(--font-weight-medium);
}

.note {
  color: var(--color-text-secondary);
}
</style>
