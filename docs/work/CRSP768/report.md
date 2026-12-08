# CRSP768 report (RELEASE-131): console Images page matches review build

Status: READY. Started 09:09 Lisbon (UTC+0), 08 Dec.

## Steps
- [x] Branch CRSP768-images-parity from origin/CRSP753-ui-sync (a882276c); base merged again (d3c1040d)
- [x] Setup (node24, gitleaks, pnpm install, docs scripts)
- [x] Read prototype Images page (origin/LOOK145-review-1207) and console images/registry screens
- [x] One Images page with 8 tabs (Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings), each its own address (`/pool/shared/images?tab=<id>`, Images has no query)
- [x] Image registry folded in: `/pool/shared/registry` opens the Images tab, `/registry/budgets` opens Retention, `/registry/mirror` opens Mirror (query kept). There was never a separate caches address; Caches is `?tab=caches`.
- [x] Rebuild now (Builds tab, "Image of each machine") and Clear (Caches tab, row action, asks first) kept; Build again on a failed build and on each build row
- [x] Shared parts only; new words in next-version content.md ("Images page words (CRSP768)"), CHANGES C34
- [x] Gaps list with API fields (web-console spec 4.7, below)
- [x] Typecheck, lint, unit tests
- [x] e2e slices (spec edits in the PR body only, never committed)
- [x] Shots prototype vs console, 8 tabs x 1300/393/360, parity list
- [x] Feature spec (web-console 4.7, registry screens table) and change notes

## Gaps (the API does not send it; the tab shows what the API has)
- Layers count per image version: `RegistryImageSummary.layer_count` (column left out)
- Every repository using a version: `RegistryImageSummary.repositories[]` (only `source_repository` today)
- Scan findings and tools: `listRegistryScanFindings` (severity, id, package, installed/fixed version, image ids)
- Per-upstream mirror numbers: `RegistryMirrorSettings.upstreams[]` as objects (`cached_bytes`, `hit_rate`, `pulls_7_days`, `saved_bytes`, `enabled`)
- Names of every build step: `ImageBuild.steps[]` (only current `step_name`)
- Profile labels: `ImageProfile.labels[]`
- Profile choice per repository in one call: `listRepositoryImageProfiles`
- Scan again from the list: `POST /registry/images/{id}/scan`
- Roll back from the Images row (the image page has it)
- Cache hits, misses, last eviction: `Cache.hits`, `Cache.misses`, `Cache.last_evicted_at`

## Checks (local, 08 Dec)
- Console: typecheck ok, lint ok, vitest 1774/1774
- packages/ui vitest 1324/1325: the 1 failure (`Chip.test.tsx`, LOOK226 44 px hit area) fails the same on origin/CRSP753-ui-sync without this branch's change; not this task's
- Docs: docs_check --strict 0 errors 0 warnings; design scans and citations ok
- e2e (Playwright, bin/crsp, spec edits applied locally):
  - registry.spec, runners-images-doctor.spec, flows-machines.spec: all pass
  - design-layout + a11y entries for images/registry/shared: 34/34
  - ux-routes for /pool/shared/images and the 3 registry redirects: pass
  - ux-routes elsewhere: 10 routes fail on the `[touch]` (inline links under 44 px) and `[primary]` guards; routes /repositories, /runs, /pool/machines, /pool/runners, /pool/shared, /analytics/savings; no file of those screens is changed by this branch (the touch guard came with the base merge)

## Fixes found by e2e
- Live mark name now starts with its visible words ("Live 09:52. ..."); the shared live mark puts spaces between dot, word and time (axe label-content-name-mismatch)
- Tab row wraps like the prototype (no sideways scroll; navScroll/tabEdges guards)
- Images, Builds, Profiles, Scans tables sit in panes (pane guard)
- Images tab still lists images when builds do not load

## Parity
See `shots/parity.md`. Same: title, tab labels and order, tab addresses, Needs you message, breadcrumb. Different: where the API lacks data (gaps above), the console's existing parts kept (cache hub, budgets, downloads), the Needs you wording comes from the registry recommendation.

## Owner questions
None blocking. Open: should the gaps above become API tasks?
