<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import ActionFailure from '../components/ActionFailure.vue';
import OpenSampleButton from '../components/OpenSampleButton.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { useMessages } from '../i18n/index.ts';

// The sample build (D335, D337, D458): progress while the engine builds, then
// the way to open it, or what failed and Rebuild. There is no cancel, so
// leaving this screen does not stop the build; Settings shows it again.
const { t } = useMessages();
const engine = useEngine();
const restart = useAction();
const loadFailure = ref<unknown>(null);
const state = engine.sample.state;
const build = computed(() => engine.sample.document.value?.build ?? null);

onMounted(async () => {
  try {
    await engine.sample.load();
    engine.sample.follow();
  } catch (error) {
    loadFailure.value = error;
  }
});

async function rebuild(): Promise<void> {
  await restart.run(() => engine.sample.build());
}

registerScreen({ label: () => t('sample.heading'), parents: () => [] });
</script>

<template>
  <h1>{{ t('sample.heading') }}</h1>
  <ActionFailure
    v-if="loadFailure !== null"
    :error="loadFailure"
    @retry="engine.sample.load()"
  />
  <section v-else-if="state === 'building'" aria-live="polite">
    <h2>{{ t('sample.buildHeading') }}</h2>
    <p>{{ t('sample.buildIntro') }}</p>
    <progress
      :value="build?.completed_steps ?? 0"
      :max="Math.max(build?.total_steps ?? 1, 1)"
    />
    <p v-if="build !== null">
      {{
        t('sample.progress', {
          done: build.completed_steps,
          total: build.total_steps,
        })
      }}
    </p>
    <ActionFailure
      v-if="engine.sample.followFailure.value !== null"
      :error="engine.sample.followFailure.value"
      @retry="engine.sample.follow()"
    />
  </section>
  <section v-else-if="state === 'ready' || state === 'outdated'">
    <p role="status">{{ t('sample.buildReady') }}</p>
    <OpenSampleButton />
  </section>
  <section v-else-if="state === 'failed'">
    <p role="alert">{{ t('sample.buildFailed') }}</p>
    <p v-if="build?.failure?.reason" class="reason">
      {{ build.failure.reason }}
    </p>
    <button type="button" @click="rebuild()">{{ t('sample.rebuild') }}</button>
    <ActionFailure
      v-if="restart.failure.value !== null"
      :error="restart.failure.value"
    />
  </section>
  <section v-else-if="state === 'absent'">
    <p>{{ t(`sample.state.absent`) }}</p>
    <button type="button" @click="rebuild()">{{ t('sample.build') }}</button>
    <ActionFailure
      v-if="restart.failure.value !== null"
      :error="restart.failure.value"
    />
  </section>
  <p v-else>{{ t('common.loading') }}</p>
</template>

<style scoped>
progress {
  inline-size: min(32rem, 100%);
}

.reason {
  max-inline-size: 48rem;
}
</style>
