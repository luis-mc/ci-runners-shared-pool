# LOOK217 report

Branch `LOOK217-shared-services-registry` from `LOOK145-prototype-review`. Draft PR #901.

## Status

In progress (2026-12-07 15:20 UTC): routing fix and Image registry page pushed; GitHub App, Images, Cloud connectors pages being built (part B).

## 1. Shared services under Setup (D306)

- `places.ts`: `SHARED_PATH` = `/pool/shared` (was `/settings/shared`); `CLOUD_PATH`, `REGISTRY_PATH`, `IMAGES_PATH`, `GITHUB_PATH` follow: `/pool/shared/{cloud,registry,images,github}`. New `OLD_SHARED_PATH`.
- `main.tsx`: `/settings/shared` and `/settings/shared/:service` redirect to `/pool/shared[/<service>]` (`OldSharedRedirect`, services217.tsx); `/settings/github` redirects to `/pool/shared/github`. The old `SHARED_PATH -> SHARED_SERVICES_PATH` route is gone (same address now).
- `demo.ts`: every preset that opened `/settings/shared/*` or `/settings/github` opens `/pool/shared/*`.
- Result (checked by Playwright): Setup tab lit, Shared services lit in the sub-nav, Radar prompt `crsp Setup > Shared services /pool/shared/<service>`, page breadcrumb `Setup > Shared services > <service>` (`useServiceCrumbs`).
- grep `/settings/shared` and `SHARED_PATH` users: Doctor (placePath -> GITHUB_PATH), overview, Shared services table and elements9 `SharedScreen` all use the constants, so they follow. Help and the command palette had no shared-service link.
- Left for others (not my files): `analytics6.tsx:1308` links `/settings/cloud` (the Settings value "cloud"; LOOK215 owns analytics6/settings6). `settings6.tsx` still draws `GithubPanel` on Settings; LOOK215 removes shared services from Settings. The Radar prompt names area > page only (packages/ui `placeOf`); the third crumb is drawn by the frame's shared Breadcrumbs.
- `setup8.tsx` `RegistryScreen` (old one-strip page) is no longer routed; left in place to keep the diff narrow.

## 2. Image registry page

`/pool/shared/registry`, `services217.tsx` + model `registry217.ts`. Parity list: `docs/work/LOOK217/parity.md`.

- Status line (shared `Live`): state word (working / needs you / read-only, cleaning up) · used of budget · Distribution 3.1.2 · address · pulls today · pull in flight with GB done; live from the sim clock.
- Lead: shared `Message` per thing that needs the owner, each with its one action: failed scan (Scan again), critical finding (Open Scans), budget >= 85% (Clean up now), update waiting for a yes (Replace).
- Tabs (shared `Tabs`, `?tab=`): Images (Table: image, key+arch, state, size, last pulled, pulls 7 d, used by, scan; row action Replace / Roll back; expand: name, key, only-here bytes, profile, state note, repositories, jobs, runners now, SBOM summary, vulnerabilities, layers table, Scan again, Delete behind a Dialog), Mirror (facts, mirror on/off SettingRow, upstream table with per-upstream Switch), Retention (used per kind, last/next cleanup, six SettingRows with defaults, next cleanup alone / waits for yes, Clean up now), Scans (counts by severity, tools, vulnerability table), Settings (facts: software, address, TLS/CA, access, pinning, telemetry; SettingRows: storage folder, cleanup day/time, mirror folder, mirror budget, tag re-check).
- States (`?show=`): `registry=empty|many|problem|cleaning`, `viewer` (every action locked with reason, settings read-only). Presets `setup-registry-*`.

## Checks

- typecheck green; prettier clean on changed files; pre-push gates pass.
- Registry rendered at 360, 393, 1300 px x 5 tabs x 6 states (normal, problem, empty, many, cleaning, viewer): 90 renders, 0 page errors, no horizontal page scroll.
- Actions driven in Playwright: expand Layers, Replace (busy then done, message gone), Roll back, Delete dialog then row gone, Clean up now (status line read-only, then "Just now, freed"), viewer buttons disabled.
- Other layouts: classic, bulletin, gates, mission, sheet render at 360 and 1300 with no error.
