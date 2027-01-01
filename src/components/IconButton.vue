<script setup lang="ts">
/* global HTMLButtonElement, KeyboardEvent -- DOM type; src/ configures no browser globals */
import { ref } from 'vue';

// A small button with a symbol in place of text, for an action whose symbol is
// well known. The label is its accessible name and shows in a tooltip on hover
// and on keyboard focus; Escape dismisses the tooltip while the pointer or
// focus stays (WCAG 1.4.13). Attributes (type, aria-*, class, events) fall
// through to the button.
export type IconName =
  | 'add'
  | 'refresh'
  | 'rename'
  | 'delete'
  | 'details'
  | 'schedule'
  | 'prices'
  | 'clear'
  | 'filter';

defineProps<{ icon: IconName; label: string }>();

const dismissed = ref(false);
const button = ref<HTMLButtonElement | null>(null);
defineExpose({ focus: () => button.value?.focus() });

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' && !dismissed.value) {
    dismissed.value = true;
    event.stopPropagation();
  }
}

const paths: Record<IconName, string[]> = {
  add: ['M5 12h14', 'M12 5v14'],
  // A clock face with its hands.
  schedule: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0', 'M12 7v5l3 2'],
  refresh: [
    'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8',
    'M21 3v5h-5',
    'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16',
    'M8 16H3v5',
  ],
  rename: [
    'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z',
    'm15 5 4 4',
  ],
  delete: [
    'M3 6h18',
    'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6',
    'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2',
    'M10 11v6',
    'M14 11v6',
  ],
  // A dollar sign: the prices of the screen.
  prices: ['M12 2v20', 'M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6'],
  // A circle with a cross: clears what a form holds.
  clear: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'm15 9-6 6', 'm9 9 6 6'],
  // A funnel: what narrows a list.
  filter: ['M22 3H2l8 9.46V19l4 2v-8.54z'],
  details: [
    'M12 16v-4',
    'M12 8h.01',
    'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
  ],
};
</script>

<template>
  <button
    ref="button"
    class="icon-button"
    :aria-label="label"
    @keydown="onKey"
    @mouseleave="dismissed = false"
    @blur="dismissed = false"
  >
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path v-for="path in paths[icon]" :key="path" :d="path" />
    </svg>
    <span class="tip" :class="{ dismissed }" aria-hidden="true">{{
      label
    }}</span>
  </button>
</template>

<style scoped>
.icon-button {
  align-items: center;
  display: inline-flex;
  justify-content: center;
  min-block-size: var(--control-size);
  min-inline-size: var(--control-size);
  padding: var(--space-1);
  position: relative;
}

.icon-button.highlighted {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-surface);
}

.tip {
  background: var(--color-surface-raised);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  box-shadow: 0 0 var(--space-2) var(--color-shadow);
  color: var(--color-text);
  font-size: var(--font-size-small);
  inset-block-start: calc(100% + var(--space-1));
  inset-inline-end: 0;
  opacity: 0;
  padding: var(--space-1) var(--space-2);
  pointer-events: none;
  position: absolute;
  visibility: hidden;
  white-space: nowrap;
  z-index: 5;
}

.icon-button:hover .tip:not(.dismissed),
.icon-button:focus-visible .tip:not(.dismissed) {
  opacity: 1;
  visibility: visible;
}
</style>
