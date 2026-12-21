import type { MessageKey } from '../i18n/index.ts';

// The section of the Desktop app's guide that each main screen links to (D615).
// The key is the route's name. A route that is not here has no link: Help,
// the guides, About, Try it and the screens that only add or follow something.
// A test fails when a section named here is not in the guide (D611).
export type LearnMoreTarget = {
  // The id of a section of the guide.
  section: string;
  // The message that names the screen, for the link's accessible name.
  screen: MessageKey;
};

export const learnMoreTargets: Record<string, LearnMoreTarget> = {
  overview: { section: 'overview', screen: 'learnMore.screens.overview' },
  'getting-started': {
    section: 'getting-started',
    screen: 'learnMore.screens.gettingStarted',
  },
  analyze: { section: 'analyze-a-ticker', screen: 'learnMore.screens.analyze' },
  watchlists: { section: 'watchlists', screen: 'learnMore.screens.watchlists' },
  watchlist: { section: 'watchlists', screen: 'learnMore.screens.watchlist' },
  refreshes: { section: 'refreshes', screen: 'learnMore.screens.refreshes' },
  refresh: {
    section: 'saved-runs-and-comparisons',
    screen: 'learnMore.screens.refresh',
  },
  'refresh-progress': {
    section: 'refreshes',
    screen: 'learnMore.screens.refreshProgress',
  },
  settings: { section: 'settings', screen: 'learnMore.screens.settings' },
  runs: {
    section: 'saved-runs-and-comparisons',
    screen: 'learnMore.screens.runs',
  },
  run: {
    section: 'saved-runs-and-comparisons',
    screen: 'learnMore.screens.run',
  },
};
