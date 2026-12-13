<script setup lang="ts">
/* global document, HTMLElement, HTMLInputElement -- DOM types; src/ configures no browser globals */
import { computed, nextTick, ref, useId } from 'vue';
import { ApiError } from '../api/client.ts';
import {
  computerTimeZone,
  formatLocalTime,
  inWeekOrder,
  readSchedule,
  timeZoneChoices,
  weekDayNames,
  type ScheduleDocument,
  type WeekDay,
} from '../api/schedules.ts';
import { useScreenData } from '../api/useScreenData.ts';
import { useAction } from '../composables/useAction.ts';
import { formatInstant, formatList } from '../i18n/format.ts';
import { useMessages } from '../i18n/index.ts';
import ActionFailure from './ActionFailure.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import PanelSection from './PanelSection.vue';
import ScreenState from './ScreenState.vue';

// The schedule of one watchlist (D540): the days, the time and the time zone
// of its scheduled refresh. The panel shows the schedule the engine last
// answered; Set or Change opens the fields, Save sends the whole schedule, and
// Remove deletes it after a confirmation. The screen shows what each did.
const props = defineProps<{ watchlistId: string; watchlistName: string }>();
// What a save or a removal did, for the screen's notification block
// (SCREEN_LAYOUT): the screen shows one block, under its title row.
const emit = defineEmits<{
  done: [key: 'schedule.saved' | 'schedule.removed'];
}>();

const { t, locale } = useMessages();
const { state, reload, replace } = useScreenData(
  (client) => readSchedule(client, props.watchlistId),
  [],
  [() => props.watchlistId],
);
const stored = computed(() =>
  state.value.kind === 'ready' ? state.value.data : null,
);

const dayNames = computed(() => weekDayNames(locale.value));
const summary = computed(() => {
  const schedule = stored.value;
  if (schedule === null) return null;
  const names = inWeekOrder(schedule.days).map(
    (day) => dayNames.value.find((item) => item.day === day)?.name ?? day,
  );
  return t('schedule.summary', {
    days: formatList(locale.value, names),
    time: formatLocalTime(locale.value, schedule.local_time),
    zone: schedule.time_zone,
  });
});

// The fields, shown only while the person sets or changes the schedule.
const editing = ref(false);
const days = ref<WeekDay[]>([]);
const time = ref('');
const zone = ref(computerTimeZone());
const zones = computed(() =>
  timeZoneChoices([
    computerTimeZone(),
    zone.value,
    ...(stored.value === null ? [] : [stored.value.time_zone]),
  ]),
);

const save = useAction();
const remove = useAction();
// A field the person must fill before anything is sent.
const missing = ref<'days' | 'time' | null>(null);
const headingId = 'watchlist-schedule-heading';
const messageId = useId();
const timeId = useId();
const zoneId = useId();
const firstDay = ref<HTMLInputElement[]>([]);
const timeInput = ref<HTMLInputElement | null>(null);
const editButton = ref<HTMLElement | null>(null);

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

// The fields start from the stored schedule, or empty with the computer's zone.
async function openFields(): Promise<void> {
  const schedule: ScheduleDocument | null = stored.value;
  days.value = schedule === null ? [] : inWeekOrder(schedule.days);
  time.value = schedule?.local_time ?? '';
  zone.value = schedule?.time_zone ?? computerTimeZone();
  missing.value = null;
  save.clear();
  editing.value = true;
  await nextTick();
  firstDay.value[0]?.focus();
}

async function closeFields(): Promise<void> {
  editing.value = false;
  missing.value = null;
  save.clear();
  await nextTick();
  editButton.value?.focus();
}

function edited(): void {
  missing.value = null;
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
  replace(result.value.data);
  emit('done', 'schedule.saved');
  await closeFields();
}

// Remove, after a confirmation (D540).
const removing = ref(false);
const removeOpener = ref<HTMLElement | null>(null);

function openRemove(opener: HTMLElement): void {
  remove.clear();
  removeOpener.value = opener;
  removing.value = true;
}

function closeRemove(): void {
  removing.value = false;
  const gone =
    remove.failure.value instanceof ApiError &&
    remove.failure.value.reasonCode === 'schedule_not_found';
  remove.clear();
  if (gone) void reload();
}

async function confirmRemove(): Promise<void> {
  const result = await remove.run((client) =>
    client.delete('/v1/watchlists/{watchlist_id}/schedule', {
      path: { watchlist_id: props.watchlistId },
    }),
  );
  if (!result?.ok) return;
  removing.value = false;
  replace(null);
  emit('done', 'schedule.removed');
  // The Remove button is gone: focus goes to the panel's title.
  await nextTick();
  document.getElementById(headingId)?.focus();
}
</script>

<template>
  <PanelSection :heading-id="headingId" focusable>
    <template #title>{{ t('schedule.heading') }}</template>
    <p class="note">{{ t('schedule.note') }}</p>
    <p v-if="state.kind === 'loading'" role="status" class="note">
      {{ t('common.loading') }}
    </p>
    <ScreenState
      v-else-if="state.kind !== 'ready'"
      :state="state"
      @retry="reload()"
    />
    <form v-else-if="editing" novalidate @submit.prevent="submit()">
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
            @change="edited()"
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
          @input="edited()"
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
      <div class="buttons">
        <button
          type="submit"
          class="primary"
          :aria-disabled="save.pending.value ? 'true' : 'false'"
        >
          {{ save.pending.value ? t('actions.saving') : t('schedule.save') }}
        </button>
        <button type="button" @click="closeFields()">
          {{ t('actions.cancel') }}
        </button>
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
    </form>
    <template v-else>
      <p v-if="state.data === null">{{ t('schedule.none') }}</p>
      <template v-else>
        <p>{{ summary }}</p>
        <p>
          {{
            t('schedule.next', {
              date: formatInstant(locale, state.data.next_run_at),
            })
          }}
        </p>
      </template>
      <div class="buttons">
        <button ref="editButton" type="button" @click="openFields()">
          {{ state.data === null ? t('schedule.set') : t('schedule.change') }}
        </button>
        <button
          v-if="state.data !== null"
          type="button"
          class="danger"
          @click="openRemove($event.currentTarget as HTMLElement)"
        >
          {{ t('schedule.remove') }}
        </button>
      </div>
    </template>
  </PanelSection>
  <ConfirmDialog
    v-if="removing"
    :title="t('schedule.removeTitle', { name: watchlistName })"
    :confirm-label="t('schedule.removeAction')"
    :pending-label="t('actions.removing')"
    :pending="remove.pending.value"
    :error="remove.failure.value"
    :opener="removeOpener"
    @confirm="confirmRemove()"
    @cancel="closeRemove()"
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
  grid-template-columns: max-content minmax(0, 20rem);
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.field-message {
  color: var(--color-negative);
  margin: 0;
}
</style>
