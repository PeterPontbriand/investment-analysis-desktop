import { setFirstRunDismissed } from '../../src/preferences.ts';

// Screen tests start with the first-run screen already left, so it does not
// stand in front of the screen under test; its own tests are in the browser.
setFirstRunDismissed();
