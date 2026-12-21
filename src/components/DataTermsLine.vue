<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useEngine } from '../api/engine.ts';
import {
  licenseClassLabels,
  type LicenseClass,
} from '../composables/dataTerms.ts';
import { useMessages } from '../i18n/index.ts';
import TermTrigger from './TermTrigger.vue';

// The line "Data terms:" of a screen that shows provider data (D624 to D629).
// `classes` is the screen's classes already merged in the engine's order, and
// each one opens the engine's term for it. With no class the line is absent:
// the application never guesses one (D627). `sources` are provider ids whose
// names come from the engine's information, never from application text.
const props = defineProps<{
  classes: readonly LicenseClass[];
  sources?: readonly string[];
}>();

const { t } = useMessages();
const engine = useEngine();

const sourceNames = computed(() =>
  (props.sources ?? []).map((id) => engine.info.providerName(id) ?? id),
);

onMounted(() => {
  // The provider names come from the engine information; its failure only
  // leaves the identifiers in their place.
  if ((props.sources ?? []).length > 0) void engine.info.load().catch(() => {});
});
</script>

<template>
  <p v-if="classes.length > 0" class="data-terms">
    <TermTrigger term-id="license-class" :name="t('dataTerms.labelName')">{{
      t('dataTerms.label')
    }}</TermTrigger>
    <template v-for="(item, index) in classes" :key="item">
      {{ index === 0 ? ' ' : ''
      }}<TermTrigger
        :term-id="licenseClassLabels[item].term"
        :name="t(licenseClassLabels[item].message)"
        >{{ t(licenseClassLabels[item].message) }}</TermTrigger
      >{{
        index < classes.length - 1
          ? t('dataTerms.separator')
          : t('dataTerms.end')
      }}
    </template>
    <template v-if="sourceNames.length > 0">
      {{ ' ' }}{{ t('dataTerms.sources') }}
      {{ sourceNames.join(t('dataTerms.separator')) }}{{ t('dataTerms.end') }}
    </template>
  </p>
</template>

<style scoped>
.data-terms {
  color: var(--color-text-secondary);
  font-size: var(--font-size-small);
  margin-block: var(--space-1) var(--space-3);
}
</style>
