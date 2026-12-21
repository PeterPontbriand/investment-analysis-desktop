<script setup lang="ts">
import PanelSection from './PanelSection.vue';
import { useMessages } from '../i18n/index.ts';
import { setTheme, theme, themes } from '../theme.ts';

// The Desktop's own appearance setting: the colour theme. The choice is kept on
// this PC, and "system" follows the operating system.
const { t } = useMessages();
</script>

<template>
  <PanelSection heading-id="appearance-heading">
    <template #title>{{ t('appearance.heading') }}</template>
    <fieldset class="themes">
      <legend>{{ t('appearance.theme') }}</legend>
      <label v-for="choice in themes" :key="choice">
        <input
          type="radio"
          name="theme"
          :value="choice"
          :checked="theme === choice"
          @change="setTheme(choice)"
        />
        {{ t(`appearance.${choice}`) }}
      </label>
    </fieldset>
  </PanelSection>
</template>

<style scoped>
.themes {
  border: 0;
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
}

legend {
  margin-block-end: var(--space-2);
  padding: 0;
}

label {
  align-items: center;
  display: flex;
  gap: var(--space-2);
}
</style>
