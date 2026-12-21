import { execFileSync } from 'node:child_process';

// Directory prefixes whose changes require the Rust and Tauri steps.
export const SHELL_PATH_PREFIXES: readonly string[] = [
  'src-tauri/',
  'src/platform/',
  'tests/shell/',
];

// Exact files whose changes require the Rust and Tauri steps.
export const SHELL_PATH_FILES: readonly string[] = [
  'wdio.conf.js',
  'rust-toolchain.toml',
  'pnpm-lock.yaml',
];

// Returns the input paths that match a shell path, in input order, without duplicates.
export function shellPathsChanged(paths: readonly string[]): string[] {
  const matched: string[] = [];
  for (const path of paths) {
    const isShell =
      SHELL_PATH_FILES.includes(path) ||
      SHELL_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));
    if (isShell && !matched.includes(path)) matched.push(path);
  }
  return matched;
}

function git(args: string[]): string[] {
  const out = execFileSync('git', args, { encoding: 'utf8' });
  return out.split(/\r?\n/).filter((line) => line !== '');
}

// Lists paths changed against the merge base with origin/main, plus untracked files, or the first git error.
export function listChangedPaths(): { paths: string[] } | { error: string } {
  try {
    const base = git(['merge-base', 'HEAD', 'origin/main'])[0];
    if (base === undefined) return { error: 'no merge base with origin/main' };
    const tracked = git(['diff', '--name-only', base]);
    const untracked = git(['ls-files', '--others', '--exclude-standard']);
    return { paths: [...new Set([...tracked, ...untracked])] };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export type GateMode =
  | 'full'
  | 'fast'
  | 'slice'
  | 'web'
  | 'shell'
  | 'checks'
  | 'browser'
  | 'native'
  | 'shell-rust'
  | 'shell-e2e';

// The two groups of shell steps that CI runs as separate jobs.
export type ShellGroup = 'rust' | 'e2e';

// Which kinds of step a mode runs: the dependency install, the web steps (everything
// that is not a shell step), the browser steps (the Playwright install and the Chromium and
// WebKit tests, which are web steps that the fast mode leaves out), and the Rust and Tauri
// shell steps.
export type StepSelection = {
  install: boolean;
  web: boolean;
  browser: boolean;
  shell: boolean;
  // When set, only the shell steps of this group run.
  shellGroup?: ShellGroup;
};

export function selectSteps(
  mode: GateMode,
  shellChanged: boolean,
): StepSelection {
  switch (mode) {
    case 'full':
      return { install: true, web: true, browser: true, shell: true };
    case 'fast':
      return { install: true, web: true, browser: false, shell: false };
    case 'slice':
      return { install: true, web: true, browser: true, shell: shellChanged };
    case 'web':
      return { install: true, web: true, browser: true, shell: false };
    case 'shell':
      return { install: true, web: false, browser: false, shell: true };
    // The web steps without the browser tests: CI runs the browser tests as separate jobs.
    case 'checks':
      return { install: true, web: true, browser: false, shell: false };
    // The browser tests alone.
    case 'browser':
      return { install: true, web: false, browser: true, shell: false };
    // Everything except the browser tests, which do not depend on the operating system.
    case 'native':
      return { install: true, web: true, browser: false, shell: true };
    case 'shell-rust':
      return {
        install: true,
        web: false,
        browser: false,
        shell: true,
        shellGroup: 'rust',
      };
    case 'shell-e2e':
      return {
        install: true,
        web: false,
        browser: false,
        shell: true,
        shellGroup: 'e2e',
      };
  }
}
