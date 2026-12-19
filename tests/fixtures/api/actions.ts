// Typed answers to the watchlist actions, shared by Vitest and Playwright.
import type { components } from '../../../src/api/schema.ts';
import type { WatchlistWithEntries } from '../../../src/api/watchlists.ts';
import { coreId, entryId, summaryOf, watchlistDocuments } from './data.ts';
import { failure, type Reply } from './server.ts';

type Schemas = components['schemas'];

export const unreadableEntry: Schemas['UnreadableEntryDocument'] = {
  entry_id: entryId(1, 2),
  entry_number: 2,
  method_id: 'retired_method',
  reason: 'Entry 2 was saved by a different version and cannot be read.',
  ticker: 'ACME',
};

// The failure of an entries page that holds an entry the engine cannot read
// (engine 0.2.0a15): the only place that names the entry.
export function unreadableFailure(
  entry: Schemas['UnreadableEntryDocument'] = unreadableEntry,
): Reply {
  const reply = failure(409, 'stored_selection_unreadable', entry.reason);
  return {
    ...reply,
    body: { ...(reply.body as Schemas['FailureEnvelope']), unreadable: entry },
  };
}

const core = watchlistDocuments[coreId]!;

// The answer to adding entries: the watchlist's document and a warning for
// each ticker the engine could not confirm (API.16, D282).
export const entriesAdded = (
  watchlist: Schemas['WatchlistDocument'],
  warnings: Schemas['EntryWarningDocument'][] = [],
): Schemas['EntriesAddedDocument'] => ({
  schema_version: 2,
  watchlist,
  warnings,
});

export const notRecognized = (
  ticker: string,
): Schemas['EntryWarningDocument'] => ({
  ticker,
  code: 'ticker_not_recognized',
  reason_code: null,
  template: 'No data provider recognizes {ticker}. Check the ticker.',
  arguments: { ticker },
  message: `No data provider recognizes ${ticker}. Check the ticker.`,
});

export const notChecked = (
  ticker: string,
  reason: Schemas['FailureReasonCode'] = 'provider_unreachable',
): Schemas['EntryWarningDocument'] => ({
  ticker,
  code: 'ticker_not_checked',
  reason_code: reason,
  template: '{ticker} could not be checked.',
  arguments: { ticker },
  message: `${ticker} could not be checked.`,
});

export const notInSecList = (
  ticker: string,
  strategies = 'Graham Number',
): Schemas['EntryWarningDocument'] => ({
  ticker,
  code: 'ticker_not_in_sec_list',
  reason_code: null,
  template:
    "{ticker} is not in SEC EDGAR's ticker list, so {strategies} will be unavailable for it.",
  arguments: { ticker, strategies },
  message: `${ticker} is not in SEC EDGAR's ticker list, so ${strategies} will be unavailable for it.`,
});

export const newWatchlistId = '44444444-4444-4444-8444-444444444444';

export const createdWatchlist: Schemas['WatchlistDocument'] = {
  schema_version: 3,
  watchlist_id: newWatchlistId,
  display_name: 'Growth',
  entry_count: 0,
  created_at: '2026-11-16T17:00:00+00:00',
  updated_at: null,
  latest_refresh: null,
};

export const renamedWatchlist: Schemas['WatchlistDocument'] = {
  ...summaryOf(core),
  display_name: 'Core renamed',
};

export const renamed: Schemas['WatchlistRenameDocument'] = {
  schema_version: 3,
  watchlist: renamedWatchlist,
};

// The watchlist after its entry 1 was removed, numbered again. The entries
// keep their IDs.
export const afterRemoval: WatchlistWithEntries = {
  ...core,
  entry_count: core.entries.length - 1,
  entries: core.entries
    .slice(1)
    .map((entry, i) => ({ ...entry, index: i + 1 })),
};

export const removal = (
  removed: number,
  watchlist: Schemas['WatchlistDocument'] = summaryOf(afterRemoval),
): Schemas['WatchlistRemovalDocument'] => ({
  schema_version: 3,
  removed,
  watchlist,
});

export const deleted: Schemas['WatchlistDeleteDocument'] = {
  schema_version: 3,
  deleted: true,
  watchlist: summaryOf(core),
};

export const created = (
  body: unknown,
  status = 201,
  language: string | null = 'en',
): Reply => ({ status, body, language });

export const failures = {
  nameConflict: failure(
    409,
    'watchlist_name_conflict',
    'A watchlist named Core already exists.',
  ),
  empty: failure(409, 'watchlist_empty', 'The watchlist has no entries.'),
  entryNotFound: failure(
    404,
    'watchlist_entry_not_found',
    'The watchlist has no entry 9.',
  ),
  refreshRunning: failure(
    409,
    'refresh_job_running',
    'Refresh 5a6f0c1e is already running.',
  ),
  notFound: failure(404, 'watchlist_not_found', 'No such watchlist.'),
  busy: failure(503, 'database_busy', 'The database is busy.'),
};
