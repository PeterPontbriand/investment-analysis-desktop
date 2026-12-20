import { describe, expect, it } from 'vitest';
import {
  checkReasons,
  entriesWithoutRun,
  latestActivity,
  missedSchedule,
  needsCheck,
  shownEndState,
  watchlistsToCheck,
  type RefreshItem,
  type ScheduleItem,
  type WatchlistItem,
} from '../../src/views/overviewModel.ts';

const refresh = (overrides: Partial<RefreshItem> = {}): RefreshItem => ({
  refresh_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  watchlist_id: '11111111-1111-4111-8111-111111111111',
  watchlist_name: 'Core',
  first_completed_at: '2026-12-01T10:00:00+00:00',
  last_completed_at: '2026-12-01T10:05:00+00:00',
  run_count: 3,
  outcome_counts: {
    completed: 3,
    unavailable: 0,
    not_applicable: 0,
    failed: 0,
  },
  origin: 'schedule',
  origin_kind: 'schedule',
  started_at: '2026-12-01T09:59:00+00:00',
  ended_at: '2026-12-01T10:06:00+00:00',
  end_state: 'completed',
  entry_count: 3,
  unexpected_problem_count: 0,
  not_started_count: 0,
  ...overrides,
});

const watchlist = (id: string, latest: RefreshItem | null): WatchlistItem => ({
  watchlist_id: id,
  display_name: `List ${id}`,
  entry_count: 3,
  created_at: '2026-11-01T10:00:00+00:00',
  updated_at: null,
  latest_refresh: latest,
});

describe('the facts of a refresh on the Overview (D564)', () => {
  it('shows every end state but completed, and none without a record or while it runs', () => {
    expect(shownEndState(refresh())).toBeNull();
    expect(shownEndState(refresh({ end_state: null }))).toBeNull();
    for (const state of ['queued', 'stopped', 'failed', 'interrupted'] as const)
      expect(shownEndState(refresh({ end_state: state }))).toBe(state);
  });

  it('counts the entries that saved no run, an empty count as none', () => {
    expect(
      entriesWithoutRun(
        refresh({ unexpected_problem_count: 2, not_started_count: 5 }),
      ),
    ).toEqual({ unexpected: 2, notStarted: 5 });
    expect(
      entriesWithoutRun(
        refresh({ unexpected_problem_count: null, not_started_count: null }),
      ),
    ).toEqual({ unexpected: 0, notStarted: 0 });
  });
});

describe('the watchlists to check (D565)', () => {
  it('leaves out a refresh in which every entry completed', () => {
    expect(needsCheck(refresh())).toBe(false);
  });

  it('lists a failed result, but not an unavailable or not applicable one (D590)', () => {
    const withOne = (code: 'unavailable' | 'not_applicable' | 'failed') =>
      refresh({
        outcome_counts: {
          completed: 2,
          unavailable: 0,
          not_applicable: 0,
          failed: 0,
          [code]: 1,
        },
      });
    expect(needsCheck(withOne('failed'))).toBe(true);
    expect(needsCheck(withOne('unavailable'))).toBe(false);
    expect(needsCheck(withOne('not_applicable'))).toBe(false);
  });

  it('lists an entry with an unexpected problem or an entry not started', () => {
    expect(needsCheck(refresh({ unexpected_problem_count: 1 }))).toBe(true);
    expect(needsCheck(refresh({ not_started_count: 1 }))).toBe(true);
  });

  it('lists a refresh that ended stopped, failed or interrupted, and no other end state', () => {
    for (const state of ['stopped', 'failed', 'interrupted'] as const)
      expect(needsCheck(refresh({ end_state: state }))).toBe(true);
    expect(needsCheck(refresh({ end_state: 'queued' }))).toBe(false);
    expect(needsCheck(refresh({ end_state: null }))).toBe(false);
  });

  it('lists a refresh from before the engine kept records by its runs alone', () => {
    const old = refresh({
      end_state: null,
      unexpected_problem_count: null,
      not_started_count: null,
      started_at: null,
      ended_at: null,
    });
    expect(needsCheck(old)).toBe(false);
    expect(
      needsCheck({
        ...old,
        outcome_counts: { ...old.outcome_counts, failed: 1 },
      }),
    ).toBe(true);
  });

  it('orders the list by the latest refresh, newest first, and skips a watchlist with no refresh (D567)', () => {
    const stopped = (ended: string) =>
      refresh({ end_state: 'stopped', ended_at: ended });
    const items = [
      watchlist('a', stopped('2026-12-01T10:00:00+00:00')),
      watchlist('b', null),
      watchlist('c', stopped('2026-12-03T10:00:00+00:00')),
      watchlist('d', refresh()),
      watchlist('e', stopped('2026-12-02T10:00:00+00:00')),
    ];
    expect(
      watchlistsToCheck(items).map((item) => item.watchlist.watchlist_id),
    ).toEqual(['c', 'e', 'a']);
  });

  it('takes the latest activity from the end, else the latest run, else the start', () => {
    expect(latestActivity(refresh())).toBe('2026-12-01T10:06:00+00:00');
    expect(latestActivity(refresh({ ended_at: null }))).toBe(
      '2026-12-01T10:05:00+00:00',
    );
    expect(
      latestActivity(
        refresh({
          ended_at: null,
          first_completed_at: null,
          last_completed_at: null,
        }),
      ),
    ).toBe('2026-12-01T09:59:00+00:00');
  });
});

describe('a missed scheduled refresh (D565 (d))', () => {
  const schedule = (
    id: string,
    result: ScheduleItem['last_due_result'],
    dueAt: string | null = '2026-12-04T23:30:00Z',
  ): ScheduleItem => ({
    schema_version: 2,
    watchlist_id: id,
    watchlist_name: `List ${id}`,
    days: ['mon'],
    local_time: '18:30',
    time_zone: 'America/Toronto',
    next_run_at: '2026-12-07T23:30:00Z',
    last_due_at: dueAt,
    last_due_result: result,
    last_refresh_id: null,
  });

  it('is a due time the engine skipped or could not start, and no other', () => {
    expect(missedSchedule(schedule('a', 'skipped_late'))).toEqual({
      dueAt: '2026-12-04T23:30:00Z',
      result: 'skipped_late',
    });
    expect(missedSchedule(schedule('a', 'not_started'))?.result).toBe(
      'not_started',
    );
    expect(missedSchedule(schedule('a', 'started'))).toBeNull();
    expect(missedSchedule(schedule('a', null, null))).toBeNull();
    expect(missedSchedule(undefined)).toBeNull();
  });

  it('lists a watchlist with or without a refresh, ordered with the refreshes by the later time', () => {
    const items = [
      watchlist(
        'a',
        refresh({
          end_state: 'stopped',
          ended_at: '2026-12-03T10:00:00+00:00',
        }),
      ),
      watchlist('b', null),
      watchlist('c', refresh()),
      watchlist('d', null),
    ];
    const listed = watchlistsToCheck(items, [
      schedule('b', 'skipped_late', '2026-12-05T10:00:00+00:00'),
      schedule('c', 'not_started', '2026-12-02T10:00:00+00:00'),
      schedule('d', 'started'),
    ]);
    expect(listed.map((item) => item.watchlist.watchlist_id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(listed[0]?.refresh).toBeNull();
    expect(listed[1]?.missed).toBeNull();
    expect(listed[2]?.missed?.result).toBe('not_started');
  });
});

describe('why a watchlist is listed (D591)', () => {
  const missed = {
    dueAt: '2026-12-04T23:30:00Z',
    result: 'skipped_late' as const,
  };

  it('gives every reason, most serious first', () => {
    const all = refresh({
      end_state: 'stopped',
      outcome_counts: {
        completed: 1,
        unavailable: 4,
        not_applicable: 2,
        failed: 3,
      },
      unexpected_problem_count: 2,
      not_started_count: 5,
    });
    expect(checkReasons(all, missed)).toEqual([
      { kind: 'ended', state: 'stopped' },
      { kind: 'missed', missed },
      { kind: 'failedResults', count: 3 },
      { kind: 'unexpected', count: 2 },
      { kind: 'notStarted', count: 5 },
    ]);
  });

  it('gives no reason for a refresh that completed, with or without unavailable results', () => {
    expect(checkReasons(refresh(), null)).toEqual([]);
    expect(
      checkReasons(
        refresh({
          outcome_counts: {
            completed: 1,
            unavailable: 80,
            not_applicable: 13,
            failed: 0,
          },
        }),
        null,
      ),
    ).toEqual([]);
  });

  it('gives a missed scheduled refresh as the reason for a watchlist with no refresh', () => {
    expect(checkReasons(null, missed)).toEqual([{ kind: 'missed', missed }]);
    expect(checkReasons(null, null)).toEqual([]);
  });

  it('keeps the reasons with each listed watchlist', () => {
    const listed = watchlistsToCheck([
      watchlist('a', refresh({ end_state: 'interrupted' })),
    ]);
    expect(listed[0]?.reasons).toEqual([
      { kind: 'ended', state: 'interrupted' },
    ]);
  });
});
