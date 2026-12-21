import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createTheme, type Theme } from '../../src/theme.ts';

function memoryStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe('theme', () => {
  it('follows the system by default and for an unknown saved value', () => {
    expect(
      createTheme(
        () => memoryStore(),
        () => {},
      ).theme.value,
    ).toBe('system');
    expect(
      createTheme(
        () => memoryStore({ 'iad.theme': 'purple' }),
        () => {},
      ).theme.value,
    ).toBe('system');
  });

  it('saves the choice, shows it, and reads it back at the next start', () => {
    const store = memoryStore();
    const shown: Theme[] = [];
    const first = createTheme(
      () => store,
      (value) => shown.push(value),
    );
    first.setTheme('dark');
    expect(shown).toEqual(['dark']);
    expect(
      createTheme(
        () => store,
        () => {},
      ).theme.value,
    ).toBe('dark');
  });

  it('applies the saved theme at start', () => {
    const shown: Theme[] = [];
    createTheme(
      () => memoryStore({ 'iad.theme': 'light' }),
      (value) => shown.push(value),
    ).applyTheme();
    expect(shown).toEqual(['light']);
  });

  it('keeps the choice for the session when the store fails', () => {
    const broken = {
      getItem: () => {
        throw new Error('no store');
      },
      setItem: () => {
        throw new Error('no store');
      },
    };
    const theme = createTheme(
      () => broken,
      () => {},
    );
    theme.setTheme('light');
    expect(theme.theme.value).toBe('light');
  });
});

describe('the fixed themes in tokens.css', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const colors = (block: string): string[] =>
    [...block.matchAll(/(--color-[\w-]+):\s*([^;]+);/g)].map(
      (m) => `${m[1]}:${m[2]}`,
    );
  const light = colors(/:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '');
  const dark = colors(
    /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(
      css,
    )?.[1] ?? '',
  );

  it('repeats the light colours', () => {
    const forced = /:root\[data-theme='light'\]\s*\{([^}]*)\}/.exec(css)?.[1];
    expect(light.length).toBeGreaterThan(10);
    expect(colors(forced ?? '')).toEqual(light);
  });

  it('repeats the dark colours', () => {
    const forced = /:root\[data-theme='dark'\]\s*\{([^}]*)\}/.exec(css)?.[1];
    expect(dark.length).toBeGreaterThan(10);
    expect(colors(forced ?? '')).toEqual(dark);
  });
});
