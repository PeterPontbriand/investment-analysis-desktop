import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';
import tauriConf from './src-tauri/tauri.conf.json' with { type: 'json' };

// Dates are checked in this zone; worker processes inherit it.
process.env.TZ = 'America/Toronto';

export default defineConfig({
  plugins: [vue()],
  define: { __APP_VERSION__: JSON.stringify(tauriConf.version) },
  resolve: {
    alias: {
      '@test-locales': fileURLToPath(
        new URL('./src/i18n/no-test-catalogs.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts', 'tests/tools/**/*.test.ts'],
    setupFiles: ['tests/unit/setup.ts'],
  },
});
