import { ref } from 'vue';

// The colour theme the person chose in Settings, kept across restarts in the
// webview's local storage like the other preferences. "system" follows the
// operating system's light or dark setting (the default). A reading or writing
// failure means the default.
export type Theme = 'system' | 'light' | 'dark';

export const themes: readonly Theme[] = ['system', 'light', 'dark'];

type Store = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const themeKey = 'iad.theme';

function isTheme(value: string | null): value is Theme {
  return themes.some((theme) => theme === value);
}

export function createTheme(store: () => Store, apply: (theme: Theme) => void) {
  function read(): Theme {
    try {
      const saved = store().getItem(themeKey);
      return isTheme(saved) ? saved : 'system';
    } catch {
      return 'system';
    }
  }

  const theme = ref<Theme>(read());

  // Shows the chosen theme; tokens.css has one block for each fixed theme.
  function applyTheme(): void {
    apply(theme.value);
  }

  function setTheme(value: Theme): void {
    theme.value = value;
    applyTheme();
    try {
      store().setItem(themeKey, value);
    } catch {
      // The choice holds until the application closes.
    }
  }

  return { theme, setTheme, applyTheme };
}

export const { theme, setTheme, applyTheme } = createTheme(
  () => globalThis.localStorage,
  (value) => {
    const root = globalThis.document.documentElement;
    if (value === 'system') delete root.dataset['theme'];
    else root.dataset['theme'] = value;
  },
);
