<script setup lang="ts">
import { inject } from 'vue';
import { panelLevelKey } from './panelLevel.ts';
// A titled block of a screen: the title sits just above the panel, not inside
// it (SCREEN_LAYOUT). The section is named by its title. `focusable` lets a
// link to the title move focus to it. `bare` leaves out the panel, for content
// that draws its own: a table is its own panel, never a panel inside a panel.
defineProps<{ headingId: string; focusable?: boolean; bare?: boolean }>();
// A group of panels (SettingsGroup) has a title of its own, so its panels' titles
// are one level lower.
const level = inject(panelLevelKey, 2);
</script>

<template>
  <section :aria-labelledby="headingId">
    <component
      :is="`h${level}`"
      :id="headingId"
      class="panel-title"
      :tabindex="focusable ? -1 : undefined"
    >
      <slot name="title" />
    </component>
    <slot v-if="bare" />
    <div v-else class="panel">
      <slot />
    </div>
  </section>
</template>

<style scoped>
/* The title belongs to the panel below it, so it sits close to it. */
.panel-title {
  margin-block: var(--space-4) var(--space-2);
}
</style>
