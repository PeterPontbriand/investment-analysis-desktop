// The `ian` commands that make the sandbox's data, in order.

export type SandboxCommand = { step: string; args: string[] };

export const throwawayFile = 'sandbox.sqlite3';
export const emptyWatchlistName = 'Sandbox Empty';
export const scratchWatchlistName = 'Sandbox Scratch';
export const canadaWatchlistName = 'Sandbox Canada';
// The Canadian entry the sandbox starts with: a Canadian listing the engine links to its
// SEC filer, so a refresh shows the linking and the converted quote's exchange rate.
export const canadaTicker = 'WCN.TO';

// Offline only: no refresh and no analysis, so no result is stored and nothing here needs an SEC
// identity (D469, amended by D507). Adding the Canadian entry only records it; the engine's check
// of the ticker is a warning that never fails the add. The sample workspace comes with
// the engine, and the owner opens it through the application.
export const setupCommands: SandboxCommand[] = [
  { step: 'Database', args: ['db', 'upgrade'] },
  { step: 'Database', args: ['db', 'status'] },
  { step: 'Watchlists', args: ['watchlist', 'create', emptyWatchlistName] },
  { step: 'Watchlists', args: ['watchlist', 'create', scratchWatchlistName] },
  {
    step: 'Watchlists',
    args: ['watchlist', 'create', canadaWatchlistName],
  },
  {
    step: 'Watchlists',
    args: [
      'watchlist',
      'add-selection',
      'graham-growth',
      canadaWatchlistName,
      canadaTicker,
      '--expected-growth',
      '5',
      '--aaa-yield',
      '4.5',
    ],
  },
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
