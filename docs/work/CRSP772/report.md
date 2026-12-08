# CRSP772 report: console parity after RELEASE-131

Status: IN PROGRESS
Branch: CRSP772-parity (base origin/CRSP744-integration 0a7fc590)

## Steps
- [x] Branch + tools set up
- [x] Draft PR to main: #935
- [x] 1. Re-check console vs prototype: 60 rows in `differences.md` (44 page pairs at 1300 and 393 px, bulletin, dark)
- [x] 2. Header one row, no footer (D424): no role beside login, no key-hint bar, no Data as of; phone menu = shared PhoneMenu tab bar (D367)
- [x] 3. Runner page (D425): head on every tab, Overview/Setup/Health/Events by ?tab=, one ActionBar; real API (job-stats, audit)
- [ ] 4. Repository and GitHub page tabs
- [x] 5. Settings > Updates (D426): the 'Change it' pane no longer wraps the form's own panes (Pane in Pane = the double frame and cramped overlap)
- [ ] 6. Remaining differences in my files
- [ ] Tests, docs, gate

## Differences (screen | what differs | fixed / left + reason)
| Screen | Differs | Result |
|---|---|---|
| Shell header | role beside login; prototype: version + Commands | fixed |
| Shell footer | key-hint bar, Data as of | fixed (removed) |
| Shell phone | Menu button vs bottom tab bar | fixed (PhoneMenu) |
| Overview (mocked) | page fault: fixture finding without `fix` | fixed (fixture) |
| Area pages | place bar shown | left: UX-112 |
| Runner page | one long page vs tabs + ActionBar | fixed |
| Runner page | Last seen, Uptime, CPU/Mem/Disk, Image, Work folder, per-runner timeout/slots/clean settings, Restart | left: no API data |
| Settings > Updates | Pane inside Pane | fixed |

## Choices taken while owner away
- Header keeps the person's menu (login, sign out): the prototype has no sign-out at all; UX-69 names the login in the top bar. Role moved into that menu only.
- Place bar stays on an area's own pages (prototype draws none there): UX-112 one breadcrumb on every page, unit tests need it.
- Runner page: route stays /pool/runners/:id (prototype /:machine/:runner); title is the runner name; job stats use 7-day window; Clear now is a plain button (one ActionBar); Remove keeps in-place confirm (no wizard); no Restart (no API).
- Updates: long build-metadata versions overflow at 360 px in shared UpdatesCard (packages/ui); left, real versions are semver.
- Work split: re-check (parity tool, prototype LOOK145-review-1207 vs console 0a7fc590), Runner page, Repository+GitHub tabs, Settings > Updates run as parallel sub-agents in worktrees; header, docs, words, gate by me.

## Open questions for owner

## Status of each re-check row (differences.md #)
- Fixed in CRSP772: 4 (phone tab bar), 5 (header row), 6 (footer), 38 and 60 (Runner page tabs and action bar), 51 (Updates single frame; page kept per D426), overview/doctor fault in mocks (fixture `fix`).
- In CRSP772, from the Repository/GitHub agent: 27, 28 (Repository tabs), 41 (GitHub tabs).
- Left, other task of this release: 32-35 machine page and tabs, 45-49 Analytics (CRSP763); old screens (CRSP773).
- Left, rule: 2, 3 breadcrumb on every page (UX-112, one breadcrumb, unit tests rely on it).
- Left, out of my files, proposed as a follow-up task: 7-9 overview cards, 10-24 Pool lists, run and job pages, 25-26 repositories list, 29-31 add repository and pool configuration and sizes, 36-37 and 39 add machine, runners list, add runners (wizard vs one page), 40 cloud connectors, 42 images, 44 Doctor fix buttons (mock data has none), 50 and 59 Settings as one page (big change, owner decision needed), 52 audit counts, 54 notices, 55 help arrows, 58 phone lists.
- Not a difference: 13, 43, 53, 56, 57 (review aids or match).
- Tooling: 1 the parity tool table (`scripts/design/parity/presets.ts`) is stale for LOOK145; mocks miss compare, job log and doctor runs; console mock fleet no longer follows the prototype. Proposed follow-up.
