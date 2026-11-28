<script setup lang="ts">
import { computed } from 'vue';
import type { components } from '../api/schema.ts';
import { useMessages } from '../i18n/index.ts';
import TermTrigger from './TermTrigger.vue';

// Why a run has no number, as the engine explains it: four parts, each in the
// engine's own words. A part the engine leaves null is left out with its label.
const props = defineProps<{
  explanation: components['schemas']['ExplanationPart'] | null;
  // The content language of the document that carried the explanation.
  lang: string | null;
}>();

const { t } = useMessages();

const rows = computed(() => {
  const part = props.explanation;
  if (part === null) return [];
  return [
    { key: 'needs', label: t('runDetail.explanation.needs'), text: part.needs },
    { key: 'found', label: t('runDetail.explanation.found'), text: part.found },
    {
      key: 'whyNoNumber',
      label: t('runDetail.explanation.whyNoNumber'),
      text: part.why_no_number,
    },
    {
      key: 'youCan',
      label: t('runDetail.explanation.youCan'),
      text: part.you_can,
    },
  ].filter((row) => row.text !== null);
});
</script>

<template>
  <section v-if="explanation !== null" aria-labelledby="run-explanation">
    <h2 id="run-explanation">
      <TermTrigger
        :term-id="explanation.term"
        :name="t('runDetail.explanation.heading')"
        >{{ t('runDetail.explanation.heading') }}</TermTrigger
      >
    </h2>
    <dl data-testid="run-explanation-parts">
      <div v-for="row in rows" :key="row.key" class="part">
        <dt>{{ row.label }}</dt>
        <dd :lang="lang ?? undefined">{{ row.text }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
dl {
  margin: 0;
}

.part {
  margin-block-end: var(--space-3);
}

dt {
  font-weight: var(--font-weight-medium);
}

dd {
  margin: 0;
}
</style>
