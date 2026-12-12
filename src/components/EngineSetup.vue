<script setup lang="ts">
/* global HTMLElement -- the browser's DOM type; src/ configures no browser globals */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useMessages, type MessageKey } from '../i18n/index.ts';
import { setupSteps, type SetupFailure } from '../platform/index.ts';

// The setup screen (D404): shown in place of the screens while the managed
// engine installs, and when its setup failed. It says first that the first
// start needs the internet, shows the steps with the current one marked in
// words, and for a failure explains it in investor words with Try again and,
// where it applies, Repair. An update of the shared engine that waits for a
// refresh to end shows that, with Update now (D530).
const engine = useEngine();
const { t } = useMessages();

const view = computed(() => engine.setup.value);
const failed = computed(() => {
  const current = view.value;
  return current.kind === 'failed' ? current : null;
});
const waiting = computed(() => view.value.kind === 'waiting');
const currentIndex = computed(() => {
  const current = view.value;
  return current.kind === 'installing' ? setupSteps.indexOf(current.step) : -1;
});

const failureMessages: Record<SetupFailure, MessageKey> = {
  offline: 'engineSetup.failure.offline',
  check_failed: 'engineSetup.failure.checkFailed',
  would_not_start: 'engineSetup.failure.wouldNotStart',
};

function statusOf(index: number): MessageKey {
  if (index < currentIndex.value) return 'engineSetup.status.done';
  if (index === currentIndex.value) return 'engineSetup.status.current';
  return 'engineSetup.status.waiting';
}

// What assistive technology hears: the current step, or the failure message.
const announcement = computed(() => {
  const current = view.value;
  if (current.kind === 'installing')
    return t('engineSetup.announce.installing', {
      step: t(`engineSetup.steps.${current.step}`),
    });
  if (current.kind === 'failed') return t(failureMessages[current.failure]);
  if (current.kind === 'waiting') return t('engineSetup.waitingMessage');
  return '';
});

// Focus goes to the heading when the screen appears, and to the message when
// a failure appears.
const heading = ref<HTMLElement | null>(null);
const message = ref<HTMLElement | null>(null);
onMounted(() => (failed.value ? message.value : heading.value)?.focus());
watch(failed, (now, before) => {
  if (now !== null && before === null)
    void nextTick(() => message.value?.focus());
});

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
  <section class="setup">
    <h1 ref="heading" tabindex="-1">
      {{
        t(
          failed
            ? 'engineSetup.failedHeading'
            : waiting
              ? 'engineSetup.waitingHeading'
              : 'engineSetup.heading',
        )
      }}
    </h1>
    <template v-if="waiting">
      <p class="message">{{ t('engineSetup.waitingMessage') }}</p>
      <p class="actions">
        <button type="button" :disabled="busy" @click="act(engine.updateNow)">
          {{ t('engineSetup.updateNow') }}
        </button>
      </p>
    </template>
    <template v-else-if="failed">
      <p ref="message" tabindex="-1" class="message">
        {{ t(failureMessages[failed.failure]) }}
      </p>
      <p class="actions">
        <button type="button" class="primary" @click="act(engine.retry)">
          {{ t('common.tryAgain') }}
        </button>
        <button v-if="failed.repair" type="button" @click="act(engine.repair)">
          {{ t('engineSetup.repair') }}
        </button>
      </p>
    </template>
    <template v-else>
      <p class="notice">{{ t('engineSetup.internetNotice') }}</p>
      <ol :aria-label="t('engineSetup.stepsLabel')" class="steps">
        <li
          v-for="(step, index) in setupSteps"
          :key="step"
          :aria-current="index === currentIndex ? 'step' : undefined"
          :class="{ current: index === currentIndex }"
        >
          {{
            t('engineSetup.step', {
              step: t(`engineSetup.steps.${step}`),
              status: t(statusOf(index)),
            })
          }}
        </li>
      </ol>
    </template>
    <p class="visually-hidden" role="status" aria-live="polite">
      {{ announcement }}
    </p>
  </section>
</template>

<style scoped>
.setup {
  max-inline-size: 40rem;
}

.notice {
  margin-block: var(--space-3);
}

.steps {
  margin: 0;
  padding-inline-start: var(--space-5);
}

.steps li {
  margin-block-end: var(--space-1);
}

.steps li.current {
  font-weight: var(--font-weight-medium);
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
