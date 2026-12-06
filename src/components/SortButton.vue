<script setup lang="ts">
import { useMessages } from '../i18n/index.ts';

// The control that orders a table by one column. With no `label` it is a small
// arrow beside a header's own text; with one, the header's text is the control.
// The column's th carries aria-sort, so the state is announced there.
defineProps<{
  direction: 'ascending' | 'descending' | null;
  column: string;
  label?: string;
}>();
defineEmits<{ sort: [] }>();

const { t } = useMessages();
</script>

<template>
  <button
    type="button"
    class="sort"
    :aria-label="
      label === undefined ? t('common.sortBy', { column }) : undefined
    "
    @click="$emit('sort')"
  >
    <template v-if="label !== undefined">{{ label }}</template>
    <span class="arrow" :class="direction ?? 'none'" aria-hidden="true"></span>
  </button>
</template>

<style scoped>
.sort {
  align-items: center;
  background: none;
  border: none;
  color: inherit;
  display: inline-flex;
  font: inherit;
  gap: var(--space-1);
  padding: 0 var(--space-1);
}

.sort:hover {
  color: var(--color-text);
}

.arrow {
  block-size: 0.6em;
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
  background: currentcolor;
  inline-size: 0.6em;
  opacity: 0.35;
}

.arrow.ascending,
.arrow.descending {
  opacity: 1;
}

.arrow.descending {
  transform: rotate(180deg);
}
</style>
