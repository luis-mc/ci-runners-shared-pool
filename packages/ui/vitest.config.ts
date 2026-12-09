import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'ui',
    // OPT-9: one jsdom per worker; src/testing/setup.ts cleans up after each test.
    isolate: false,
    setupFiles: ['./src/testing/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    // STACKSPEC 11.3: a suite that finds no tests fails.
    passWithNoTests: false,
    // STACKSPEC 11.4 G1: a unit test that needs more than 10 s is broken.
    testTimeout: 10_000,
    hookTimeout: 10_000,
  },
});
