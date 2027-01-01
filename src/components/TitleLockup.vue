<script setup lang="ts">
/* global document, SVGTextElement -- DOM types; src/ configures no browser globals */
import { nextTick, onMounted, ref, watch } from 'vue';
import { useMessages } from '../i18n/index.ts';

// The name above the menu: the suite on one line, and below it the application,
// at the same width. Each line is a drawing whose frame is the measured text, so
// both scale to the width of the panel without a style attribute, which the
// content security policy refuses.
const { t, locale } = useMessages();
const lines = ['title.suite', 'title.desktop'] as const;
const texts = ref<SVGTextElement[]>([]);
const frames = ref<string[]>(['0 -13 176 16', '0 -13 60 16']);

function measure(): void {
  texts.value.forEach((text, index) => {
    // A test environment with no layout cannot measure text.
    const box = text.getBBox?.();
    if (box === undefined || !(box.width > 0)) return;
    frames.value[index] = `${box.x} ${box.y} ${box.width} ${box.height}`;
  });
}

onMounted(() => {
  measure();
  // The width changes once the fonts have loaded.
  void document.fonts?.ready.then(measure);
});
watch(locale, () => void nextTick(measure));
</script>

<template>
  <p class="product">
    <svg v-for="(line, index) in lines" :key="line" :viewBox="frames[index]">
      <text ref="texts">{{ t(line) }}</text>
    </svg>
  </p>
</template>

<style scoped>
.product {
  font-weight: var(--font-weight-medium);
  margin-block: 0 var(--space-6);
  padding-inline: var(--space-2);
}

svg {
  display: block;
  inline-size: 100%;
}

text {
  fill: currentcolor;
  font-size: var(--font-size-body);
}
</style>
