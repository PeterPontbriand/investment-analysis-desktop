<script setup lang="ts">
/* global HTMLElement, HTMLInputElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, onMounted, ref, useId } from 'vue';
import { ApiError } from '../api/client.ts';
import {
  computerTimeZone,
  inWeekOrder,
  timeZoneChoices,
  weekDayNames,
  type ScheduleDocument,
  type WeekDay,
} from '../api/schedules.ts';
import { useAction } from '../composables/useAction.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import ConfirmDialog from './ConfirmDialog.vue';

// The schedule of one watchlist, in a header panel (D540, D545): the days, the
// time and the time zone of its scheduled refresh. Save sends the whole
// schedule. Remove asks for a confirmation in a dialog over the page, then
// deletes it. The parent mounts this to open it and unmounts it to close it;
// focus then returns to the control that opened it.
const props = defineProps<{
  watchlistId: string;
  watchlistName: string;
  // The stored schedule, as the engine last answered; null when none.
  schedule: ScheduleDocument | null;
  opener: HTMLElement | null;
}>();
const emit = defineEmits<{
  saved: [schedule: ScheduleDocument];
  removed: [];
  close: [];
}>();

const { t, locale } = useMessages();
const messageId = useId();
const timeId = useId();
const zoneId = useId();
const firstDay = ref<HTMLInputElement[]>([]);
const timeInput = ref<HTMLInputElement | null>(null);

// The fields start from the stored schedule, or empty with the computer's zone.
const days = ref<WeekDay[]>(
  props.schedule === null ? [] : inWeekOrder(props.schedule.days),
);
const time = ref(props.schedule?.local_time ?? '');
const zone = ref(props.schedule?.time_zone ?? computerTimeZone());
const dayNames = computed(() => weekDayNames(locale.value));
const zones = computed(() =>
  timeZoneChoices([
    computerTimeZone(),
    zone.value,
    ...(props.schedule === null ? [] : [props.schedule.time_zone]),
  ]),
);

// True while the confirmation of a removal is open.
const confirming = ref(false);
const save = useAction();
const remove = useAction();
// A field the person must fill before anything is sent.
const missing = ref<'days' | 'time' | null>(null);

// The engine refuses a zone it does not know; its own text names the field
// by its API name, so the application says it in its own words.
const unknownZone = computed(() => {
  const error = save.failure.value;
  return (
    error instanceof ApiError &&
    error.reasonCode === 'invalid_parameter' &&
    (error.errors ?? []).some((one) =>
      (one.parameters ?? []).includes('time_zone'),
    )
  );
});

onMounted(() => {
  firstDay.value[0]?.focus();
});

function close(): void {
  emit('close');
  void nextTick(() => props.opener?.focus());
}

async function submit(): Promise<void> {
  if (save.pending.value) return;
  if (days.value.length === 0) {
    missing.value = 'days';
    await nextTick();
    firstDay.value[0]?.focus();
    return;
  }
  if (time.value === '') {
    missing.value = 'time';
    await nextTick();
    timeInput.value?.focus();
    return;
  }
  missing.value = null;
  const result = await save.run((client) =>
    client.put('/v1/watchlists/{watchlist_id}/schedule', {
      path: { watchlist_id: props.watchlistId },
      body: {
        days: inWeekOrder(days.value),
        // A time field can hold seconds; the engine takes HH:MM.
        local_time: time.value.slice(0, 5),
        time_zone: zone.value,
      },
    }),
  );
  if (!result?.ok) return;
  emit('saved', result.value.data);
  void nextTick(() => props.opener?.focus());
}

function askRemove(): void {
  remove.clear();
  confirming.value = true;
}

async function keepSchedule(): Promise<void> {
  confirming.value = false;
  remove.clear();
  await nextTick();
  firstDay.value[0]?.focus();
}

async function confirmRemove(): Promise<void> {
  const result = await remove.run((client) =>
    client.delete('/v1/watchlists/{watchlist_id}/schedule', {
      path: { watchlist_id: props.watchlistId },
    }),
  );
  if (result === null) return;
  // A schedule the engine no longer has needs no removing.
  const gone =
    !result.ok &&
    result.error instanceof ApiError &&
    result.error.reasonCode === 'schedule_not_found';
  if (!result.ok && !gone) return;
  // The dialog goes now, not when the panel has slid away: while it is open,
  // the page behind it cannot take the focus.
  confirming.value = false;
  await nextTick();
  emit('removed');
  void nextTick(() => props.opener?.focus());
}
</script>

<template>
  <p class="note">{{ t('schedule.note') }}</p>
  <form novalidate @submit.prevent="submit()">
    <fieldset
      class="days"
      :aria-describedby="missing === 'days' ? messageId : undefined"
    >
      <legend>{{ t('schedule.days') }}</legend>
      <label v-for="item in dayNames" :key="item.day">
        <input
          ref="firstDay"
          v-model="days"
          type="checkbox"
          :value="item.day"
          @change="missing = null"
        />
        {{ item.name }}
      </label>
    </fieldset>
    <div class="fields">
      <label :for="timeId">{{ t('schedule.time') }}</label>
      <input
        :id="timeId"
        ref="timeInput"
        v-model="time"
        type="time"
        step="60"
        :aria-invalid="missing === 'time' ? 'true' : undefined"
        :aria-describedby="missing === 'time' ? messageId : undefined"
        @input="missing = null"
      />
      <label :for="zoneId">{{ t('schedule.timeZone') }}</label>
      <select
        :id="zoneId"
        v-model="zone"
        :aria-invalid="unknownZone ? 'true' : undefined"
        :aria-describedby="unknownZone ? messageId : undefined"
        @change="save.clear()"
      >
        <option v-for="name in zones" :key="name" :value="name">
          {{ name }}
        </option>
      </select>
    </div>
    <p
      v-if="missing !== null"
      :id="messageId"
      class="field-message"
      role="alert"
    >
      {{
        missing === 'days'
          ? t('schedule.daysRequired')
          : t('schedule.timeRequired')
      }}
    </p>
    <p
      v-else-if="unknownZone"
      :id="messageId"
      class="field-message"
      role="alert"
    >
      {{ t('schedule.zoneUnknown') }}
    </p>
    <ActionFailure
      v-else-if="save.failure.value !== null"
      :id="messageId"
      class="field-message"
      :error="save.failure.value"
      @retry="submit()"
    />
    <div class="actions">
      <button
        v-if="schedule !== null"
        type="button"
        class="danger remove"
        @click="askRemove()"
      >
        {{ t('schedule.remove') }}
      </button>
      <button
        type="submit"
        class="primary"
        :aria-disabled="save.pending.value ? 'true' : 'false'"
      >
        {{ save.pending.value ? t('actions.saving') : t('schedule.save') }}
      </button>
      <button type="button" @click="close()">
        {{ t('actions.cancel') }}
      </button>
    </div>
  </form>
  <ConfirmDialog
    v-if="confirming"
    :title="t('schedule.removeTitle', { name: watchlistName })"
    :confirm-label="t('schedule.removeAction')"
    :pending-label="t('actions.removing')"
    :pending="remove.pending.value"
    :error="remove.failure.value"
    :opener="null"
    @confirm="confirmRemove()"
    @cancel="keepSchedule()"
    @retry="confirmRemove()"
  >
    <p>{{ t('schedule.removeStarted') }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.note {
  color: var(--color-text-secondary);
}

form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.days {
  border: none;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding: 0;
}

.days legend {
  margin-block-end: var(--space-2);
  padding: 0;
}

.fields {
  align-items: center;
  display: grid;
  gap: var(--space-2) var(--space-3);
  grid-template-columns: max-content minmax(0, 1fr);
}

.field-message {
  color: var(--color-negative);
  margin: 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  justify-content: flex-end;
  margin-block-start: var(--space-2);
}

/* Remove sits apart from Cancel and Save, at the start of the row. */
.remove {
  margin-inline-end: auto;
}
</style>
