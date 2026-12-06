// The application's own version, put in at build time from tauri.conf.json (the
// version the installer carries). Unit tests run without the build step, so the
// value may be missing there.
declare const __APP_VERSION__: string | undefined;

export const appVersion: string =
  typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';

// True when the application was started with `pnpm sandbox`, which sets this
// variable for the development server. An installed application never has it.
export const sandboxMode: boolean = import.meta.env.VITE_IAD_SANDBOX === '1';
