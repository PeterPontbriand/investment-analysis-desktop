import { shallowRef, watch, type ShallowRef } from 'vue';
import type { CompanyAbout } from '../api/companyAbout.ts';
import { useEngine } from '../api/engine.ts';
import type { IdentitySource } from '../api/identitySource.ts';

// What the engine holds for a ticker's company details (D417).
export type CompanyAboutState =
  | { kind: 'loading' }
  // No details are stored for the ticker.
  | { kind: 'none' }
  | { kind: 'error'; error: unknown }
  | { kind: 'stored'; about: CompanyAbout };

// Reads the stored company details of a current-ticker source through the
// cache, and reads them again when the ticker changes. A run's identity has
// none (D416): such a source asks for nothing. Nothing here asks a data
// source; that is a lookup, which only the user starts.
export function useCompanyAbout(source: () => IdentitySource): {
  state: ShallowRef<CompanyAboutState>;
  // True after a lookup found no details for the ticker shown.
  noneFound: ShallowRef<boolean>;
  reload: () => Promise<void>;
  // Shows the details a lookup answered with.
  show: (about: CompanyAbout) => void;
  // Shows that a lookup found nothing.
  showNoneFound: () => void;
} {
  const engine = useEngine();
  const state = shallowRef<CompanyAboutState>({ kind: 'loading' });
  const noneFound = shallowRef(false);
  let latest = 0;

  async function reload(): Promise<void> {
    const current = ++latest;
    const wanted = source();
    noneFound.value = false;
    if (wanted.kind !== 'currentProfile') return;
    state.value = { kind: 'loading' };
    // The source's name comes from the engine information; its failure only
    // leaves the identifier in its place.
    void engine.info.load().catch(() => {});
    try {
      const held = await engine.companyAbout.read(wanted.ticker);
      if (current === latest)
        state.value =
          held.kind === 'none'
            ? { kind: 'none' }
            : { kind: 'stored', about: held.about };
    } catch (error) {
      if (current === latest) state.value = { kind: 'error', error };
    }
  }

  function show(about: CompanyAbout): void {
    latest += 1;
    noneFound.value = false;
    state.value = { kind: 'stored', about };
  }

  function showNoneFound(): void {
    noneFound.value = true;
  }

  watch(
    () => {
      const wanted = source();
      return `${wanted.kind}|${wanted.ticker}`;
    },
    reload,
    { immediate: true },
  );
  return { state, noneFound, reload, show, showNoneFound };
}
