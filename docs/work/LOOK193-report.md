READY

# LOOK193 (port P39): Settings values

Base: origin/CRSP694-join2. Draft PR base: CRSP694-join2.

## Built
- List values for Notices, Network ports, Cloud overflow, Sign-in address, Webhooks, GitHub App key (`settingRows.tsx`, `useSettingValues`).
- Cloud overflow row opens `/setup/shared/cloud` (new `to` on `SettingRow`, used by `SettingsList`).
- Last change: newest `kind=person` audit entry, its sentence only.
- `look` layout template call removed from `LookPageSettings` (`Settings.tsx`).
- No Update channel row (D194).
- Q-D5, Q-D10: no owner answer read; recommendations followed.

## Tests
- vitest `src/screens/settings`: all pass (SettingsList 21, ListenAddress 9 after GET count shift for the extra value read).
- tsc and eslint on the console: clean. docs_check --strict: 0 errors, 0 warnings.

## Left to the join
- e2e patch `docs/work/LOOK193-e2e.patch` (settings-no-dead-bar.spec.ts): not run here.
- Parity pairs at 1300 and 393 px, Radar presets, Terminal and Bulletin, layout smoke: not runnable in cloud.
