<template>
  <div class="notice-group" role="status">
    <slot />
  </div>
</template>

<style scoped>
/* What an action just did, set apart from the text around it: a tinted block
   with an accent bar at the inline start. */
.notice-group {
  background: var(--color-surface-raised);
  border-inline-start: var(--space-1) solid var(--color-accent);
  border-radius: var(--radius-control);
  margin-block-end: var(--space-4);
  padding: var(--space-2) var(--space-4);
}

.notice-group :deep(p) {
  margin-block: var(--space-1);
}
</style>
