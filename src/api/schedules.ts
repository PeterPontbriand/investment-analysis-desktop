// The schedules of the engine's scheduled refreshes (D540): one schedule per
// watchlist, with its days, its local time and its time zone. The engine
// stores and runs them; the application only shows and sends them.
import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';
import { largestPage, readAllPages } from './watchlists.ts';

export type ScheduleDocument = components['schemas']['ScheduleDocument'];

// The days as the engine names them, in week order, Monday first.
export const weekDays = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
] as const;
export type WeekDay = (typeof weekDays)[number];

// 2024-01-01 was a Monday: day i of the week is that date plus i days.
const firstMonday = Date.UTC(2024, 0, 1);
const dayMs = 24 * 60 * 60 * 1000;

// The name of each day in the locale, in week order, Monday first.
export function weekDayNames(locale: string): { day: WeekDay; name: string }[] {
  const format = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    timeZone: 'UTC',
  });
  return weekDays.map((day, index) => ({
    day,
    name: format.format(new Date(firstMonday + index * dayMs)),
  }));
}

// The days of a schedule in week order, whatever order they were given in.
export function inWeekOrder(days: readonly string[]): WeekDay[] {
  return weekDays.filter((day) => days.includes(day));
}

// The computer's time zone, as the webview reports it.
export function computerTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

type IntlWithZones = typeof Intl & {
  supportedValuesOf?: (key: 'timeZone') => string[];
};

// The time zones to offer: the ones the webview knows, plus each zone in
// `extra` (the computer's zone, a schedule's stored zone and UTC), each once,
// in alphabetical order.
export function timeZoneChoices(
  extra: readonly string[],
  known: () => string[] = () =>
    (Intl as IntlWithZones).supportedValuesOf?.('timeZone') ?? [],
): string[] {
  const zones = new Set([...known(), ...extra, 'UTC']);
  return [...zones].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

// The schedules of the workspace in use.
export async function readSchedules(
  client: ApiClient,
): Promise<ScheduleDocument[]> {
  return readAllPages(
    async (offset) =>
      (
        await client.get('/v1/schedules', {
          query: { limit: largestPage, offset },
        })
      ).data,
  );
}

// The schedule of one watchlist, from the list; null when it has none. The
// list answers 200 either way, where the watchlist's own path answers 404 for
// a watchlist with no schedule.
export async function readSchedule(
  client: ApiClient,
  watchlistId: string,
): Promise<ScheduleDocument | null> {
  const schedules = await readSchedules(client);
  return schedules.find((one) => one.watchlist_id === watchlistId) ?? null;
}

// A schedule's time of day, written HH:MM, in the locale's short time style.
// It is a wall-clock time in the schedule's own zone, so it is formatted as is.
export function formatLocalTime(locale: string, localTime: string): string {
  const [hours, minutes] = localTime.split(':').map(Number);
  return new Intl.DateTimeFormat(locale, {
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2024, 0, 1, hours ?? 0, minutes ?? 0)));
}
