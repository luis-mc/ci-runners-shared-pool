import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: /(pairs|probe|probe2|probe3|dom)\.spec\.ts$/,
  timeout: 60_000,
  workers: 2,
  reporter: 'line',
  use: { launchOptions: { executablePath: '/opt/pw-browsers/chromium' }, colorScheme: 'dark', timezoneId: 'UTC', locale: 'en-GB' },
});
