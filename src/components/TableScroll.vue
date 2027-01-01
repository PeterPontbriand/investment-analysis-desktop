<script setup lang="ts">
/* global HTMLElement, ResizeObserver -- DOM types; src/ configures no browser globals */
import { inject, onBeforeUnmount, onMounted, ref } from 'vue';
import { inTitledPanelKey } from './panelLevel.ts';

// A table that scrolls sideways. With a `sticky` selector naming the table's
// sticky first column, the scroll container keeps that column's measured width
// as scroll padding, so whatever the browser scrolls into view (a focused link
// or button, a find result) stops clear of the column instead of under it
// (WCAG 2.4.11). The width is the column's own, measured on mount, so the padding
// is in the first render, and again when the column changes, so the two stay in
// step in both text directions (D317).
const props = defineProps<{ sticky?: string }>();

// Inside a titled panel the table is already framed.
const framed = inject(inTitledPanelKey, false);
const box = ref<HTMLElement | null>(null);
const width = ref<number | null>(null);
let observer: ResizeObserver | null = null;

onMounted(() => {
  const column =
    props.sticky === undefined
      ? null
      : (box.value?.querySelector<HTMLElement>(props.sticky) ?? null);
  if (column === null || typeof ResizeObserver === 'undefined') return;
  width.value = column.getBoundingClientRect().width;
  observer = new ResizeObserver(() => {
    width.value = column.getBoundingClientRect().width;
  });
  observer.observe(column);
});

onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div :class="framed ? undefined : 'table-panel panel'">
    <div
      ref="box"
      class="table-scroll"
      :style="
        width === null ? undefined : { scrollPaddingInlineStart: `${width}px` }
      "
    >
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* The panel frames the table; the scrolling box inside has no inline padding,
   so the sticky first column sits at its inline start. */
.table-panel {
  padding: var(--space-2) 0;
}

.table-scroll {
  overflow-x: auto;
}
</style>
