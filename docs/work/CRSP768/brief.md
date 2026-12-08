# CRSP768 brief: console Images page matches the review build, one screen for images and registry (owner 08 Dec, D414)

Read `docs/work/agent-common.md` on this notes branch first and apply it, with these changes:
- Base: `origin/CRSP753-ui-sync` (shared UI merged with the review build); merge it again after 20 min (CRSP753 pushes a main merge and fixes in parallel).
- Branch `CRSP768-images-parity`; draft PR to `CRSP744-integration` (RELEASE-131).
- Prototype: `origin/LOOK145-review-1207` (fetch fresh; `pnpm --filter ci-run-prototype dev`, Radar look), page Setup > Shared services > Images. Console: built binary or dev server on the scratch mock, as the port agents did (PR #912/#914 bodies).
- Another agent (CRSP767) changes the Shared services list, Overview, Machines, Runners and the shell; stay out of `src/shell`, `screens/crsp/overview`, `screens/pool`, `screens/runners`, `screens/machines`, and the Shared services list page.

## Owner's screenshot, 08 Dec 08:56: "Images different; console still has 2 screens for image and registry"
Console `/pool/shared/images` today: "Images and caches" with a lead, an Images pane (layers found, one image per OS, Rebuild now) beside a Caches pane (22 rows, each with Clear), and a separate Image registry screen (`/pool/shared/registry`).
Prototype: breadcrumb `Setup > Shared services > Images`; title line `Images  4 of 6 images up to date  ● live`; a Needs you message when an image waits for the owner (new image for a repository, Replace); tabs **Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings**; the Images tab is one table **Image, Key (short digest + arch), State, Size, Pulls 7 d, Used by, Build, Scan, Layers, Replace**.
Do:
1. One Images page with the prototype's tabs, each tab its own address. Fold the registry screen into it (registry size and pulls in the Images table and the Settings/Retention tabs as the prototype places them); the old `/pool/shared/registry` and caches addresses redirect to the matching tab.
2. Each tab as in the prototype. Where the API lacks a value or an action the prototype shows (Scans, Mirror, Builds steps, Profiles, Replace), show what the API has, mark the gap the way the port agents did, and list every gap in the report with the API field it needs. Do not invent data.
3. Keep every existing console action (Rebuild now, Clear a cache) reachable, on the tab where the prototype puts it.
Shared parts only (`PageTabs`/tabs part, `Table`, `Status`, `Tag`, `Message`, `ActionBar`, `Meter`); no hand-made UI; new words go to `content`.

## Checks
Console typecheck, lint, unit tests; e2e slices for every route you touch (ux-routes, design-layout, a11y; 360/393/1300 px); spec fixes as full text in the PR body, never committed. Screens prototype vs console per tab at 1300/393/360 in `docs/work/CRSP768/shots/`, with a same/different list. Feature spec and change note (docs_fold.py note).

## Rules
Report `docs/work/CRSP768/report.md` within 10 min, then after every step; push after every step. Never stop for size. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never commit spec files, no AI attribution. Final message first line READY or NOT READY; remove docs/work in the last commit.
