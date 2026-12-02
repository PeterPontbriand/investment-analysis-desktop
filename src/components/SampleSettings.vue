<script setup lang="ts">
/* global Event, HTMLElement -- DOM types; src/ configures no browser globals */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useEngine } from '../api/engine.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import LeaveSampleButton from './LeaveSampleButton.vue';
import OpenSampleButton from './OpenSampleButton.vue';

// The sample workspace's controls in Settings (D336): open, back to my
// workspace, build or rebuild, remove. The engine owns the sample; this only
// asks and shows its state (D332, D458).
const { t } = useMessages();
const engine = useEngine();
const router = useRouter();
const build = useAction();
const removal = useAction();
const asking = ref(false);
const opener = ref<HTMLElement | null>(null);
const loadFailure = ref<unknown>(null);

const state = engine.sample.state;
const active = engine.workspace.active;
const present = computed(
  () => state.value === 'ready' || state.value === 'outdated',
);
const canBuild = computed(() => engine.secIdentity.configured.value === true);

onMounted(async () => {
  try {
    await Promise.all([engine.sample.load(), engine.workspace.load()]);
    engine.sample.follow();
  } catch (error) {
    loadFailure.value = error;
  }
});

async function startBuild(): Promise<void> {
  const result = await build.run(() => engine.sample.build());
  if (result?.ok === true) await router.push({ name: 'sample-build' });
}

function ask(event: Event): void {
  opener.value = event.currentTarget as HTMLElement;
  removal.clear();
  asking.value = true;
}

async function remove(): Promise<void> {
  const result = await removal.run(() => engine.sample.remove());
  if (result?.ok === true) asking.value = false;
}
</script>

<template>
  <section aria-labelledby="sample-heading">
    <h2 id="sample-heading">{{ t('sample.heading') }}</h2>
    <p>{{ t('sample.intro') }}</p>
    <ActionFailure
      v-if="loadFailure !== null"
      :error="loadFailure"
      @retry="engine.sample.load()"
    />
    <p v-else-if="state === null">{{ t('common.loading') }}</p>
    <template v-else>
      <p>{{ t(`sample.state.${state}`) }}</p>
      <p v-if="!canBuild && !present && state !== 'building'">
        {{ t('sample.needsIdentity') }}
      </p>
      <div class="buttons">
        <OpenSampleButton v-if="present" />
        <LeaveSampleButton v-if="active === 'sample'" />
        <button
          v-if="state === 'absent' || state === 'failed'"
          type="button"
          :aria-disabled="!canBuild || build.pending.value ? 'true' : 'false'"
          @click="canBuild && startBuild()"
        >
          {{ build.pending.value ? t('sample.starting') : t('sample.build') }}
        </button>
        <button
          v-if="present"
          type="button"
          :aria-disabled="!canBuild || build.pending.value ? 'true' : 'false'"
          @click="canBuild && startBuild()"
        >
          {{ t('sample.rebuild') }}
        </button>
        <RouterLink
          v-if="state === 'building'"
          :to="{ name: 'sample-build' }"
          >{{ t('sample.seeProgress') }}</RouterLink
        >
        <button
          v-if="state === 'ready' || state === 'outdated' || state === 'failed'"
          type="button"
          :aria-disabled="active === 'sample' ? 'true' : 'false'"
          @click="active !== 'sample' && ask($event)"
        >
          {{ t('sample.remove') }}
        </button>
      </div>
      <ActionFailure
        v-if="build.failure.value !== null"
        :error="build.failure.value"
      />
    </template>
    <ConfirmDialog
      v-if="asking"
      :title="t('sample.removeTitle')"
      :confirm-label="t('sample.remove')"
      :pending-label="t('sample.removing')"
      :pending="removal.pending.value"
      :error="removal.failure.value"
      :opener="opener"
      @confirm="remove()"
      @cancel="asking = false"
      @retry="remove()"
    >
      <p>{{ t('sample.removeBody') }}</p>
    </ConfirmDialog>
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
