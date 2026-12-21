<script setup lang="ts">
/* global HTMLElement -- the browser's DOM type; src/ configures no browser globals */
import { onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';

// Shown in place of the screens after the person stopped the engine from the
// Engine panel (D582). Nothing reads the engine until the person starts it.
const engine = useEngine();
const { t } = useMessages();
const starting = useAction();
const heading = ref<HTMLElement | null>(null);
onMounted(() => heading.value?.focus());

async function start(): Promise<void> {
  const care = engine.care;
  if (care === null) return;
  await starting.run(() => care.start());
}
</script>

<template>
  <section aria-labelledby="engine-stopped-heading">
    <h1 id="engine-stopped-heading" ref="heading" tabindex="-1">
      {{ t('engineCare.stopped.heading') }}
    </h1>
    <p>{{ t('engineCare.stopped.body') }}</p>
    <ActionFailure
      v-if="starting.failure.value !== null"
      :error="starting.failure.value"
      @retry="start()"
    />
    <button
      type="button"
      :aria-disabled="starting.pending.value ? 'true' : 'false'"
      @click="start()"
    >
      {{
        starting.pending.value
          ? t('engineCare.stopped.starting')
          : t('engineCare.stopped.start')
      }}
    </button>
  </section>
</template>
