<script setup lang="ts">
/* global HTMLElement, ResizeObserver, getComputedStyle -- DOM globals; src/ configures no browser globals */
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { useMessages } from '../i18n/index.ts';

// Text that is cut after a number of lines, with "Show more" and "Show less"
// (D416). The buttons appear only when the text is actually cut: the text is
// measured when it is shown and whenever the box changes size, which a new
// width or a new text size does. Line breaks of the text are kept, and the
// text is never read as HTML.
const props = withDefaults(defineProps<{ text: string; lines?: number }>(), {
  lines: 10,
});

const { t } = useMessages();
const body = ref<HTMLElement | null>(null);
const cut = ref(false);
const expanded = ref(false);
const bodyId = useId();
let observer: ResizeObserver | null = null;

function measure(): void {
  const element = body.value;
  if (element === null) return;
  const style = getComputedStyle(element);
  const lineHeight =
    Number.parseFloat(style.lineHeight) ||
    Number.parseFloat(style.fontSize) * 1.5;
  // A pixel of slack keeps rounding from showing buttons that cut nothing.
  cut.value = element.scrollHeight > lineHeight * props.lines + 1;
}

onMounted(() => {
  measure();
  if (typeof ResizeObserver !== 'undefined' && body.value !== null) {
    observer = new ResizeObserver(measure);
    observer.observe(body.value);
  }
});
onBeforeUnmount(() => observer?.disconnect());
watch(
  () => props.text,
  async () => {
    expanded.value = false;
    await nextTick();
    measure();
  },
);
</script>

<template>
  <div>
    <p
      :id="bodyId"
      ref="body"
      class="text"
      :class="{ cut: !expanded }"
      :style="{ '--clamp-lines': lines }"
    >
      {{ text }}
    </p>
    <button
      v-if="cut"
      type="button"
      class="toggle"
      :aria-expanded="expanded ? 'true' : 'false'"
      :aria-controls="bodyId"
      @click="expanded = !expanded"
    >
      {{ expanded ? t('companyAbout.showLess') : t('companyAbout.showMore') }}
    </button>
  </div>
</template>

<style scoped>
.text {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.text.cut {
  -webkit-box-orient: vertical;
  display: -webkit-box;
  -webkit-line-clamp: var(--clamp-lines);
  line-clamp: var(--clamp-lines);
  overflow: hidden;
}

.toggle {
  margin-block-start: var(--space-2);
}
</style>
