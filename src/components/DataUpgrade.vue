<script setup lang="ts">
/* global HTMLElement -- the browser's DOM type; src/ configures no browser globals */
import { onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';

// The one-time update of the saved data (D475, D699): shown in place of every
// screen while the engine says the data needs it, because every other screen
// would fail. The Suite Manager does the update. The screen closes by itself
// when a new read of the status says that the data no longer needs it.
const { t } = useMessages();
const engine = useEngine();
const opening = useAction();
const checking = useAction();
const heading = ref<HTMLElement | null>(null);

onMounted(() => heading.value?.focus());

const open = () => opening.run(() => engine.openInstaller());
const check = () => checking.run(() => engine.database.load());
</script>

<template>
  <section aria-labelledby="upgrade-heading">
    <h1 id="upgrade-heading" ref="heading" tabindex="-1">
      {{ t('dataCare.upgrade.title') }}
    </h1>
    <p>{{ t('dataCare.upgrade.intro') }}</p>
    <p>{{ t('dataCare.upgrade.host') }}</p>
    <ActionFailure
      v-if="opening.failure.value !== null"
      :error="opening.failure.value"
      @retry="open()"
    />
    <ActionFailure
      v-if="checking.failure.value !== null"
      :error="checking.failure.value"
      @retry="check()"
    />
    <div class="buttons">
      <button type="button" class="open-manager" @click="open()">
        {{ t('suiteManager.open') }}
      </button>
      <button
        type="button"
        class="check-again"
        :aria-disabled="checking.pending.value ? 'true' : 'false'"
        @click="check()"
      >
        {{ t('dataCare.upgrade.checkAgain') }}
      </button>
    </div>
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
