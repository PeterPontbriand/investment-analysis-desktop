<script setup lang="ts">
/* global document, Element, Event, KeyboardEvent -- DOM types; src/ configures no browser globals */
import { onBeforeUnmount, useId, watch } from 'vue';

// A form that a small icon button in the title row opens. It slides down over
// the screen's content, so nothing under it moves, and slides back up. Place it
// in an element with the `header-anchor` class, around the title row. Escape
// asks the parent to close it. With `outsideCloses`, so does a press outside it
// and outside its button, which names it with aria-controls. A form with an
// action and Cancel leaves that off, so a stray press loses no typed values.
const props = defineProps<{
  id: string;
  open: boolean;
  title: string;
  outsideCloses?: boolean;
}>();
const emit = defineEmits<{ close: [by: 'escape' | 'outside'] }>();

const titleId = useId();

function onKey(event: Event): void {
  const { key, defaultPrevented, target } = event as KeyboardEvent;
  if (key !== 'Escape' || defaultPrevented) return;
  // A dialog over the page closes itself first.
  if (target instanceof Element && target.closest('dialog') !== null) return;
  emit('close', 'escape');
}

function onPress(event: Event): void {
  const target = event.target;
  if (props.outsideCloses !== true || !(target instanceof Element)) return;
  if (target.closest(`#${props.id}, [aria-controls="${props.id}"]`)) return;
  emit('close', 'outside');
}

function listen(on: boolean): void {
  const change = on ? 'addEventListener' : 'removeEventListener';
  document[change]('keydown', onKey);
  document[change]('pointerdown', onPress);
}

watch(() => props.open, listen, { immediate: true });
onBeforeUnmount(() => listen(false));
</script>

<template>
  <Transition name="slide">
    <section
      v-if="open"
      :id="id"
      class="header-panel"
      :aria-labelledby="titleId"
    >
      <div class="title">
        <h2 :id="titleId">{{ title }}</h2>
        <slot name="actions" />
      </div>
      <slot />
    </section>
  </Transition>
</template>

<style scoped>
.header-panel {
  background: var(--color-surface-raised);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-control);
  box-shadow: 0 var(--space-2) var(--space-4) var(--color-shadow);
  box-sizing: border-box;
  inline-size: min(36rem, 100%);
  inset-block-start: 100%;
  inset-inline-end: 0;
  padding: var(--space-4) var(--space-6);
  position: absolute;

  /* Above the content, below the buttons' tooltips. */
  z-index: 4;
}

.title {
  align-items: center;
  display: flex;
  gap: var(--space-2);
  margin-block-end: var(--space-3);
}

h2 {
  margin: 0;
}

/* The panel unrolls from under the title row. */
.slide-enter-active,
.slide-leave-active {
  transition:
    clip-path 0.2s ease,
    transform 0.2s ease;
}

.slide-enter-from,
.slide-leave-to {
  clip-path: inset(100% -2rem -2rem);
  transform: translateY(-100%);
}

.slide-enter-to,
.slide-leave-from {
  clip-path: inset(0 -2rem -2rem);
}

@media (prefers-reduced-motion: reduce) {
  .slide-enter-active,
  .slide-leave-active {
    transition: none;
  }
}
</style>
