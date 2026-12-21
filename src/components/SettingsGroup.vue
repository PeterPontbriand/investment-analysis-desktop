<script setup lang="ts">
import { provide } from 'vue';
import { panelLevelKey } from './panelLevel.ts';

// A named group of panels on the Settings screen: the title is a level-2
// heading, and the titles of the panels in the group are level 3.
defineProps<{ headingId: string }>();
provide(panelLevelKey, 3);
</script>

<template>
  <section :aria-labelledby="headingId">
    <h2 :id="headingId" class="group-title">
      <slot name="title" />
    </h2>
    <slot />
  </section>
</template>

<style scoped>
/* The group's title stands apart from the panel titles below it. */
.group-title {
  border-block-end: var(--border-width) solid var(--color-border);
  font-size: var(--font-size-title);
  margin-block: var(--space-6) var(--space-2);
  padding-block-end: var(--space-1);
}
</style>
