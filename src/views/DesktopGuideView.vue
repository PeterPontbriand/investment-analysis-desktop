<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { desktopGuide } from '../api/desktopGuide.ts';
import { focusHelpTarget, sectionElementId } from '../api/helpLinks.ts';
import HelpMarkdown from '../components/HelpMarkdown.vue';
import { registerScreen } from '../composables/useTrail.ts';
import { useMessages } from '../i18n/index.ts';

// The Desktop app's own guide (D608, D609): bundled text, so it shows with no
// engine request and works when the engine is stopped or not set up (D617).
const { t } = useMessages();
const route = useRoute();

// The heading the address names has focus, or the guide's title when it names
// none, on load and whenever the hash changes. The route object is shared, and
// changes before the screen goes away.
watch(
  () => route.hash,
  (hash) => {
    if (route.name === 'help-desktop-guide') focusHelpTarget(hash);
  },
  { flush: 'post' },
);
onMounted(() => focusHelpTarget(route.hash));

registerScreen({
  keepsHash: true,
  label: () => [{ text: desktopGuide.title, lang: 'en' }],
  parents: () => [{ label: t('nav.help'), to: { name: 'help' } }],
});
</script>

<template>
  <h1 tabindex="-1" lang="en">{{ desktopGuide.title }}</h1>
  <div class="guide-text">
    <HelpMarkdown :markdown="desktopGuide.introduction" lang="en" />
    <div
      v-for="section in desktopGuide.sections"
      :key="section.id"
      class="place"
    >
      <section class="panel">
        <h2 :id="sectionElementId(section.id)" tabindex="-1" lang="en">
          {{ section.heading }}
        </h2>
        <HelpMarkdown
          :markdown="section.markdown"
          lang="en"
          :section="{
            id: section.id,
            heading: section.heading,
            guide: desktopGuide.title,
          }"
        />
      </section>
    </div>
  </div>
</template>
