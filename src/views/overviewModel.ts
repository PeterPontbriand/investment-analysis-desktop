import type { components } from '../api/schema.ts';

type Schemas = components['schemas'];

export type RefreshItem = Schemas['RefreshSummaryItemDocument'];
export type WatchlistItem = Schemas['WatchlistSummaryDocument'];

// The facts of a refresh's record that the refreshes list and the comparison
// both serve.
export type RecordFacts = Pick<
  RefreshItem,
  'end_state' | 'unexpected_problem_count' | 'not_started_count'
>;

// The end states that say a refresh did not end as planned (D565 (c)). The
// rule names the engine's codes only; the application judges no outcome.
const unplannedEnds: readonly string[] = ['stopped', 'failed', 'interrupted'];

// The end state a refresh shows beside its outcomes: any served end state but
// `completed`, which the outcomes already say (D564). Null while it runs and
// for a refresh with no record.
export function shownEndState(refresh: RecordFacts): string | null {
  const state = refresh.end_state;
  return state === null || state === 'completed' ? null : state;
}

// The entries of a refresh that saved no run, by kind (D564). A count the
// record leaves empty counts as none.
export function entriesWithoutRun(refresh: RecordFacts): {
  unexpected: number;
  notStarted: number;
} {
  return {
    unexpected: refresh.unexpected_problem_count ?? 0,
    notStarted: refresh.not_started_count ?? 0,
  };
}

// Whether a watchlist's latest refresh puts it on the list of watchlists to
// check (D565): a run whose outcome is not `completed`, an entry that saved no
// run, or an end state of `stopped`, `failed` or `interrupted`.
export function needsCheck(refresh: RefreshItem): boolean {
  const counts: Record<string, number> = refresh.outcome_counts;
  const notCompleted = Object.entries(counts).some(
    ([code, count]) => code !== 'completed' && count > 0,
  );
  const { unexpected, notStarted } = entriesWithoutRun(refresh);
  return (
    notCompleted ||
    unexpected > 0 ||
    notStarted > 0 ||
    (refresh.end_state !== null && unplannedEnds.includes(refresh.end_state))
  );
}

// When a refresh last did something, as the engine orders its list: the end,
// else the latest run, else the start. Null when none is served.
export function latestActivity(refresh: RefreshItem): string | null {
  return refresh.ended_at ?? refresh.last_completed_at ?? refresh.started_at;
}

const timeOf = (instant: string | null): number =>
  instant === null ? Number.NEGATIVE_INFINITY : new Date(instant).getTime();

export type ScheduleItem = Schemas['ScheduleDocument'];

// A schedule's latest due time that started no refresh (D565 (d)): the engine
// reached it too late, or could not start the refresh.
export type MissedSchedule = {
  dueAt: string;
  result: 'skipped_late' | 'not_started';
};

export function missedSchedule(
  schedule: ScheduleItem | undefined,
): MissedSchedule | null {
  if (schedule === undefined || schedule.last_due_at === null) return null;
  const result = schedule.last_due_result;
  return result === 'skipped_late' || result === 'not_started'
    ? { dueAt: schedule.last_due_at, result }
    : null;
}

export type WatchlistToCheck = {
  watchlist: WatchlistItem;
  // The latest refresh; null when the watchlist has none.
  refresh: RefreshItem | null;
  missed: MissedSchedule | null;
};

// The watchlists to check (D565, D567), newest first: by the later of the
// latest refresh's activity and a missed due time. A watchlist with no refresh
// and no missed scheduled refresh is never listed.
export function watchlistsToCheck(
  items: WatchlistItem[],
  schedules: ScheduleItem[] = [],
): WatchlistToCheck[] {
  const byWatchlist = new Map(
    schedules.map((schedule) => [schedule.watchlist_id, schedule]),
  );
  const listed: WatchlistToCheck[] = [];
  for (const watchlist of items) {
    const refresh = watchlist.latest_refresh;
    const missed = missedSchedule(byWatchlist.get(watchlist.watchlist_id));
    if ((refresh !== null && needsCheck(refresh)) || missed !== null)
      listed.push({ watchlist, refresh, missed });
  }
  const newest = (item: WatchlistToCheck): number =>
    Math.max(
      item.refresh === null
        ? Number.NEGATIVE_INFINITY
        : timeOf(latestActivity(item.refresh)),
      item.missed === null
        ? Number.NEGATIVE_INFINITY
        : timeOf(item.missed.dueAt),
    );
  return listed.sort((a, b) => newest(b) - newest(a));
}

// The number of recent refreshes the Overview shows (D566).
export const recentRefreshCount = 5;
