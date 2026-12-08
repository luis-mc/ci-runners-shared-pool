# CRSP762 report
Cause: /settings/console is an old alias redirected with `<Navigate replace>` to /settings/look. `useNewBuild` (CRSP723) reloads on the first pathname change when the service version differs from the page build; it counted the redirect as a user move (the e2e mock reports 1.4.0), so the page reloaded under the user and lost input.
Fix: useNewBuild ignores NavigationType.Replace. Unit test for the redirect added. choice-align.spec.ts is strict again (asserts one page load). R5.171a text and change note updated.
Tests: vitest useNewBuild (8 pass), tsc, eslint, prettier.
