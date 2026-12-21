<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { sectionElementId } from '../api/helpLinks.ts';
import { learnMoreTargets } from '../api/learnMore.ts';
import { useMessages } from '../i18n/index.ts';

// One "Learn more" link on each main screen (D615, D616): it opens the section
// of the Desktop app's guide that explains the screen. The guide is bundled, so
// the link shows whatever state the engine is in (D617).
const { t } = useMessages();
const route = useRoute();
const target = computed(() =>
  typeof route.name === 'string'
    ? (learnMoreTargets[route.name] ?? null)
    : null,
);
</script>

<template>
  <div v-if="target !== null" class="learn-more">
    <RouterLink
      :to="{
        name: 'help-desktop-guide',
        hash: `#${sectionElementId(target.section)}`,
      }"
      :aria-label="
        t('learnMore.label', {
          screen: t(target.screen),
        })
      "
      >{{ t('learnMore.link') }}</RouterLink
    >
  </div>
</template>

<style scoped>
.learn-more {
  margin-block: 0 var(--space-3);
  text-align: end;
}
</style>
