// LOOK128: the Playwright configuration of the parity run (the workflow `parity.yml`). It runs `parity.run.ts`, not
// the e2e gate, so a parity run never mixes with the specs of the pull request gate.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'parity.run.ts',
  timeout: 90_000,
  workers: Number(process.env.PARITY_WORKERS ?? 4),
  retries: 0,
  reporter: [['list']],
  outputDir: process.env.PARITY_TRACE_DIR ?? '/tmp/parity-pw',
  use: {
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    // A machine with its own Chromium (PARITY_CHROMIUM) uses it; CI installs the browser the lockfile pins.
    ...(process.env.PARITY_CHROMIUM
      ? { launchOptions: { executablePath: process.env.PARITY_CHROMIUM } }
      : {}),
  },
});
