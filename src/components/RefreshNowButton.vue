<script setup lang="ts">
import IconButton from './IconButton.vue';
import { useMessages } from '../i18n/index.ts';
import type { RefreshStart } from '../composables/useRefreshStart.ts';

// "Refresh now" (D251). While a refresh is known to be running, or a start is
// pending, it ignores activation and says so with aria-disabled (D218).
const props = defineProps<{ refresh: RefreshStart; watchlistId: string }>();
const { t } = useMessages();

function activate(): void {
  if (props.refresh.pending.value || props.refresh.running.value) return;
  void props.refresh.start(props.watchlistId);
}
</script>

<template>
  <IconButton
    type="button"
    icon="refresh"
    :label="refresh.pending.value ? t('actions.starting') : t('refresh.now')"
    :aria-disabled="
      refresh.pending.value || refresh.running.value ? 'true' : 'false'
    "
    @click="activate()"
  />
</template>
