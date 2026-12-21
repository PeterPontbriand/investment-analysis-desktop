<script setup lang="ts">
import { useRouter } from 'vue-router';
import { markCrumbNavigation } from '../composables/useTrail.ts';
import { useMessages } from '../i18n/index.ts';
import type { Crumb } from './crumbs.ts';

// The way back: the screens the reader came through, or the screens above the
// current one, each a link (D380). The heading says where the reader is, so the
// trail never lists the current screen; with no crumbs there is no trail. An
// arrow and "Back to:" say what the links are for, also when there is only one
// (D647). A served part of a label carries its language (D382).
defineProps<{ crumbs: Crumb[] }>();
const router = useRouter();

// A crumb for another section of the guide on show opens no screen, so the
// section, not the next screen's heading, gets focus.
function follow(crumb: Crumb): void {
  if (router.resolve(crumb.to).path !== router.currentRoute.value.path)
    markCrumbNavigation();
}

const { t } = useMessages();
</script>

<template>
  <nav
    v-if="crumbs.length > 0"
    :aria-label="t('breadcrumb.label')"
    class="breadcrumb"
  >
    <span class="lead"
      ><svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" /></svg
      >{{ t('breadcrumb.lead') }}</span
    >
    <ol>
      <li v-for="(crumb, index) in crumbs" :key="index">
        <RouterLink :to="crumb.to" @click="follow(crumb)"
          ><template v-if="typeof crumb.label === 'string'">{{
            crumb.label
          }}</template
          ><template v-else
            ><span
              v-for="(part, at) in crumb.label"
              :key="at"
              :lang="part.lang ?? undefined"
              >{{ part.text }}</span
            ></template
          ></RouterLink
        >
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.breadcrumb {
  align-items: baseline;
  color: var(--color-text-secondary);
  display: flex;
  font-size: var(--font-size-small);
  gap: var(--space-2);
}

.lead {
  flex: none;
}

.lead svg {
  block-size: 1em;
  inline-size: 1em;
  margin-inline-end: var(--space-1);
  vertical-align: -0.125em;
}

[dir='rtl'] .lead svg {
  transform: scaleX(-1);
}

/* The trail stands alone: no underline at rest, one on hover and focus. */
.breadcrumb a {
  text-decoration-line: none;
}

.breadcrumb a:hover,
.breadcrumb a:focus-visible {
  text-decoration-line: underline;
}

.breadcrumb ol {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}

.breadcrumb li + li::before {
  content: '›';
  margin-inline-end: var(--space-2);
}
</style>
