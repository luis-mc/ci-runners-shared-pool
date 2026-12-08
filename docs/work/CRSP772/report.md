# CRSP772 report: console parity after RELEASE-131

Status: IN PROGRESS
Branch: CRSP772-parity (base origin/CRSP744-integration 0a7fc590)

## Steps
- [x] Branch + tools set up
- [x] Draft PR to main: #935
- [ ] 1. Re-check console vs prototype (difference list below)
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
