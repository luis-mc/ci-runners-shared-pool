// Playwright config for the pair spec only: no controller binary, the spec serves the built console itself.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests/web-console',
  testMatch: 'radar-pairs.spec.ts',
  reporter: 'line',
  workers: 1,
  timeout: 60_000,
  outputDir: 'test-results/radar-artifacts',
  use: { locale: 'en-US', timezoneId: 'UTC' },
});
