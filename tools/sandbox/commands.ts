// The `ian` commands that make the sandbox's data, in order.

export type SandboxCommand = { step: string; args: string[] };

export const throwawayFile = 'sandbox.sqlite3';
export const emptyWatchlistName = 'Sandbox Empty';
export const scratchWatchlistName = 'Sandbox Scratch';

// Offline only: no entries, no refresh and no analysis, so nothing here calls a
// data provider or needs an SEC identity (D469). The sample workspace comes with
// the engine, and the owner opens it through the application.
export const setupCommands: SandboxCommand[] = [
  { step: 'Database', args: ['db', 'upgrade'] },
  { step: 'Database', args: ['db', 'status'] },
  { step: 'Watchlists', args: ['watchlist', 'create', emptyWatchlistName] },
  { step: 'Watchlists', args: ['watchlist', 'create', scratchWatchlistName] },
  { step: 'Counts', args: ['runs', 'list'] },
  { step: 'Counts', args: ['runs', 'refreshes'] },
];

// Reads the tool makes beyond the document's commands: machine-readable forms
// used to check state and counts, never to parse text.
export const readCommands = {
  refreshes: ['runs', 'refreshes', '--json'],
  runs: ['runs', 'list', '--json'],
  watchlists: ['watchlist', 'list', '--json'],
} as const;
