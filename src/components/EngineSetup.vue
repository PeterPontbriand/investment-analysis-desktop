<script setup lang="ts">
/* global HTMLElement, setInterval, clearInterval -- the browser's DOM type and timers; src/ configures no browser globals */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useMessages, type MessageKey } from '../i18n/index.ts';
import type { SetupFailure } from '../platform/index.ts';

// The setup screen (D550): shown in place of the screens when the installed
// engine cannot be used. The suite installer installs and updates the engine,
// so the screen says what is wrong and offers Open Suite Manager and Check again.
// While it shows, it also checks by itself every few seconds, so it goes away
// soon after the installer has finished.
const engine = useEngine();
const { t } = useMessages();

// How often the screen checks again by itself.
const checkInterval = 5000;

const failed = computed(() => {
  const current = engine.setup.value;
  return current.kind === 'failed' ? current : null;
});

const headings: Record<SetupFailure, MessageKey> = {
  not_installed: 'engineSetup.heading.notInstalled',
  too_old: 'engineSetup.heading.tooOld',
  would_not_start: 'engineSetup.heading.wouldNotStart',
};

const message = computed(() => {
  const current = failed.value;
  if (current === null) return '';
  if (current.failure === 'not_installed')
    return t('engineSetup.message.notInstalled');
  if (current.failure === 'would_not_start')
    return t('engineSetup.message.wouldNotStart');
  if (current.installed === null || current.minimum === null)
    return t('engineSetup.message.tooOldUnknown', {
      minimum: current.minimum ?? '',
    });
  return t('engineSetup.message.tooOld', {
    minimum: current.minimum,
    installed: current.installed,
  });
});

// Focus goes to the heading when the screen appears.
const heading = ref<HTMLElement | null>(null);
onMounted(() => heading.value?.focus());
watch(
  () => failed.value?.failure,
  (now, before) => {
    if (now !== undefined && now !== before)
      void nextTick(() => heading.value?.focus());
  },
);

let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  timer = setInterval(() => {
    if (failed.value !== null) void engine.retry();
  }, checkInterval);
});
onUnmounted(() => clearInterval(timer));

const busy = ref(false);
async function act(action: () => Promise<void>): Promise<void> {
  busy.value = true;
  try {
    await action();
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section v-if="failed" class="setup">
    <h1 ref="heading" tabindex="-1">{{ t(headings[failed.failure]) }}</h1>
    <p class="message">{{ message }}</p>
    <p class="actions">
      <button
        type="button"
        class="primary"
        :disabled="busy"
        @click="act(engine.openInstaller)"
      >
        {{ t('engineSetup.openInstaller') }}
      </button>
      <button type="button" :disabled="busy" @click="act(engine.retry)">
        {{ t('engineSetup.checkAgain') }}
      </button>
    </p>
    <p class="visually-hidden" role="status" aria-live="polite">
      {{ message }}
    </p>
  </section>
</template>

<style scoped>
.setup {
  max-inline-size: 40rem;
}

.message {
  background: var(--color-surface-raised);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  margin-block: var(--space-3);
  padding: var(--space-3) var(--space-4);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
