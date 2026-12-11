import { ref } from 'vue';

// What the user chose, kept across restarts in the webview's local storage:
// the same store in the Tauri application and in a browser (D330). Reads and
// writes never throw: an unreadable or unavailable store means the default.
type Store = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const showPreviewsKey = 'iad.showPreviews';
const firstRunDismissedKey = 'iad.firstRunDismissed';
const workspaceKey = 'iad.workspace';

export function createPreferences(store: () => Store) {
  function read(): boolean {
    try {
      // Only an explicit "off" turns previews off.
      return store().getItem(showPreviewsKey) !== 'off';
    } catch {
      return true;
    }
  }

  // Whether previews (D284) open on hover and keyboard focus. The label of the
  // switch calls them popups.
  const showPreviews = ref(read());

  function setShowPreviews(value: boolean): void {
    showPreviews.value = value;
    try {
      store().setItem(showPreviewsKey, value ? 'on' : 'off');
    } catch {
      // The choice holds until the application closes.
    }
  }

  // Whether the first-run screen was left, saved or skipped (D448). It is a
  // presentation preference only: whether a user is new comes from the engine.
  function readDismissed(): boolean {
    try {
      return store().getItem(firstRunDismissedKey) === 'yes';
    } catch {
      return false;
    }
  }
  const firstRunDismissed = ref(readDismissed());

  function setFirstRunDismissed(): void {
    firstRunDismissed.value = true;
    try {
      store().setItem(firstRunDismissedKey, 'yes');
    } catch {
      // The screen is not shown again until the application closes.
    }
  }

  // Forgets that the first-run screen was left, after all data was removed
  // (D483): the person is new again.
  function clearFirstRunDismissed(): void {
    firstRunDismissed.value = false;
    try {
      store().removeItem(firstRunDismissedKey);
    } catch {
      // The choice is not kept beyond this window.
    }
  }

  // The name of the sample workspace the application works in, kept so that a
  // restart returns to it (D514); null for the user's own workspace.
  function readWorkspace(): string | null {
    try {
      const name = store().getItem(workspaceKey);
      return name === null || name === '' ? null : name;
    } catch {
      return null;
    }
  }
  const workspace = ref(readWorkspace());

  function setWorkspace(name: string | null): void {
    workspace.value = name;
    try {
      if (name === null) store().removeItem(workspaceKey);
      else store().setItem(workspaceKey, name);
    } catch {
      // The choice holds until the application closes.
    }
  }

  return {
    workspace,
    setWorkspace,
    clearFirstRunDismissed,
    showPreviews,
    setShowPreviews,
    firstRunDismissed,
    setFirstRunDismissed,
  };
}

export const {
  workspace,
  setWorkspace,
  clearFirstRunDismissed,
  showPreviews,
  setShowPreviews,
  firstRunDismissed,
  setFirstRunDismissed,
} = createPreferences(() => globalThis.localStorage);
