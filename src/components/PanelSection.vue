<script setup lang="ts">
import { provide } from 'vue';
import { inTitledPanelKey } from './panelLevel.ts';

// A titled panel of a screen, with the title inside it (SCREEN_LAYOUT). The
// section is named by its title. `focusable` lets a link to the title move focus
// to it.
defineProps<{ headingId: string; focusable?: boolean }>();
provide(inTitledPanelKey, true);
</script>

<template>
  <section class="panel" :aria-labelledby="headingId">
    <h2
      :id="headingId"
      class="panel-title"
      :tabindex="focusable ? -1 : undefined"
    >
      <slot name="title" />
    </h2>
    <slot />
  </section>
</template>

<style scoped>
.panel-title {
  margin-block-end: var(--space-2);
}
</style>
