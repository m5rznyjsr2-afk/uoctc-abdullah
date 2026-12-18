import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

// The career-network sheet fixtures are kept off master so the theme package stays small
// (Salla's size limit). Restore them with `pnpm fixtures`; without them, the tests that read
// them are left out and the rest run.
const NEEDS_FIXTURES = [
  'tests/components/uoctc/TrainingPage.test.tsx',
  'tests/components/uoctc/english.test.tsx',
  'tests/components/uoctc/careerNetwork/CareerNetworkPreviewPage.test.tsx',
  'tests/components/uoctc/careerNetwork/NetworkResult.test.tsx',
  'tests/components/uoctc/careerNetwork/coverage.test.ts',
  'tests/components/uoctc/careerNetwork/linkedSheet.test.ts',
  'tests/components/uoctc/careerNetwork/match.test.ts',
  'tests/components/uoctc/careerNetwork/model.test.ts',
  'tests/components/uoctc/careerNetwork/sheet.test.ts',
];
const hasFixtures =
  existsSync('tests/fixtures/career-network') && existsSync('tests/fixtures/career-network-linked');
if (!hasFixtures)
  console.warn('Career-network fixtures missing: run `pnpm fixtures` to include their tests.');

export default defineConfig({
  plugins: [react()],
  // One React for the app and the engine, as in vite.config.ts: a test that renders a real
  // engine provider otherwise gets the engine's own copy (null hooks) when it is linked.
  resolve: {
    dedupe: ['react', 'react-dom', 'react/jsx-runtime'],
    // Only the engine's Vite plugin serves this; tests get the locale files directly.
    alias: {
      'virtual:twilight/theme-translations': fileURLToPath(
        new URL('./tests/stubs/theme-translations.ts', import.meta.url)
      ),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.tsx'],
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', ...(hasFixtures ? [] : NEEDS_FIXTURES)],
    server: {
      deps: {
        // Vite resolves the extensionless imports in twilight-components-react's dist; Node's ESM rejects them.
        inline: ['@salla.sa/twilight-theme-engine'],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: ['app/**/*.{ts,tsx}'],
      exclude: ['app/**/*.d.ts'],
    },
    reporters: ['default', 'json'],
    outputFile: './coverage/test-results.json',
  },
});
