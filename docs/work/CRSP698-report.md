# CRSP698 report: dev-standards "Design system guard tests" red on RELEASE-118

Base: origin/CRSP682-integration f6ba7bd5. Branch CRSP698-design-guard-fix.

## The 16 items (design-system-follow, retired words)
All 16 were the string "Try again" as UI text in 13 console files and 3 packages/ui files
(App.tsx, auth/SignIn.tsx, screens/common.tsx, dependencies/GetReady.tsx, machines/MachineRestart.tsx,
machines/MachineUptime.tsx, repositories/Repositories.tsx, RepositoryWizard.tsx, layerStep.tsx, stuckRuns.tsx,
useGitHubRefresh.ts, settings/ListenAddress.tsx, setup/Setup.tsx, ui lifecycleWords.ts, components/Grant.tsx, components/Wizard.tsx).
Cause: v5 content.md retired-words table has the row `Try again | Try again` (v4 had `Check again | Try again`);
the promotion lost the word. "Try again" is the standard button word (v5 content.md line 22), so the apps are right.
Fix: the guard ignores a retired row that maps a word to itself (unit test added). Text fix in next-version
content.md (`Check again | Try again`) with CHANGES C1. v5 is frozen (digest, freeze guard) and not edited.

## Item 2: UX-1 guard
UX-1 guard cell in v5 is written `path`: note (prose with commas). The parser read prose as paths. Fix: a cell with "`: "
reads the backticked paths only. Same pass found three more cells the old parser could not read once item 2 was
past: UX-86 (`;` separator), UX-87 (`;`), UX-101 (` and `, and `apps/web/src/build.test.ts` is the real public
website file, wrongly moved to controller-console by the CRSP306 folder move). Fix: split on `,`, `;`, ` and `;
the folder move applies only when the old path no longer exists. Every guard path still has to exist.

## Items 3 and 4: parity presets test
- /setup now pairs prototype `/setup/repositories` with console `/setup`: test checks the pair explicitly.
- leftovers press name is a pattern: test checks it matches Remove the leftovers, Remove 1 item, Remove 12 items
  and rejects Remove, Remove items, Remove 3 items now.
- Real bug found: presets.ts had `\d` in a normal string (became `d`), so the console button never matched.
  Now `\\d`.
- The "1 day" range label lives in run.ts (Playwright only); no unit test reaches it.

## Owner notes
- v5 text defects (retired row, UX-1 guard cell format) stay in v5; next-version carries the row fix (C1).
  The UX-1 cell format, UX-86/87/101 separators are guard-parser tolerant now; correct them in next-version at the next promotion if wanted.
- `design_system.py visuals --apply` and docs_check (luismc-docs scripts) not available in the cloud: not run.
- eslint over all of scripts/design has 32 old errors (parity/report.mjs, run.ts); touched files are clean.

## Results
scripts/design vitest 250/250; packages/ui 1218/1218; apps/controller-console 1364/1364; typecheck ok; prettier ok.
