<script setup lang="ts">
// A titled block of a screen: the title sits just above the panel, not inside
// it (SCREEN_LAYOUT). The section is named by its title. `focusable` lets a
// link to the title move focus to it.
defineProps<{ headingId: string; focusable?: boolean }>();
</script>

<template>
  <section :aria-labelledby="headingId">
    <h2
      :id="headingId"
      class="panel-title"
      :tabindex="focusable ? -1 : undefined"
    >
      <slot name="title" />
    </h2>
    <div class="panel">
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
