// The `ian` commands that make the sandbox's data, in order.

export type SandboxCommand = { step: string; args: string[] };

export const throwawayFile = 'sandbox.sqlite3';
export const emptyWatchlistName = 'Sandbox Empty';
export const scratchWatchlistName = 'Sandbox Scratch';

// The sample is the engine's: built from its own definition, then opened, so
// the sandbox shows what a new user sees (D340). Only the two extra watchlists
// are the sandbox's own; they are made inside the opened sample workspace.
export const setupCommands: SandboxCommand[] = [
  { step: 'Database', args: ['db', 'upgrade'] },
  { step: 'Database', args: ['db', 'status'] },
  { step: 'Sample', args: ['sample', 'build'] },
  { step: 'Workspace', args: ['workspace', 'use', 'sample', '--yes'] },
  { step: 'Watchlists', args: ['watchlist', 'create', emptyWatchlistName] },
  { step: 'Watchlists', args: ['watchlist', 'create', scratchWatchlistName] },
  ...(['KO', 'MSFT', 'AAPL'] as const).flatMap((ticker) =>
    (['momentum', 'graham-number'] as const).map((method) => ({
      step: 'Entries',
      args: [
        'watchlist',
        'add-selection',
        method,
        scratchWatchlistName,
        ticker,
      ],
    })),
  ),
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
