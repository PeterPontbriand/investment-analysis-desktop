<script setup lang="ts">
import { formatInstant } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';

// The body of the details panel for a watchlist: what the screen no longer
// spends a line on.
defineProps<{ entryCount: number; createdAt: string }>();

const { t, plural, locale } = useMessages();
</script>

<template>
  <p>{{ plural('watchlist.entryCount', entryCount, { count: entryCount }) }}</p>
  <p>
    {{ t('watchlist.created', { date: formatInstant(locale, createdAt) }) }}
  </p>
</template>
