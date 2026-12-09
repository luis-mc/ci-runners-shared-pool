# LOOK248 report (G4, OPT-5 cache keys)

Files: `.github/actions/go-cache/action.yml`, `.github/actions/pnpm-cache/action.yml` only.

## Measurement (before)
Logs of the 3 latest full CI runs on `*-integration` PRs (48030082014 on 08 Dec 09:30, 48161697521 on 08 Dec 21:08, 48204520612 on 09 Dec 01:24 UTC), every job that restored a cache:
- Go: every restore, in every run, was the exact key `go-Linux-X64-9970e3ea...` (macOS: `go-macOS-ARM64-9970e3ea...`). Same entry for about 30 h, 0 misses. It is saved once and never refreshed until go.sum changes (confirms the audit).
- pnpm: always `pnpm-Linux-X64-ea685ba9...`, 0 misses.
- Restore size 708 MB (Linux Go), 788 MB (macOS Go), 293 MB / 59 MB / 33 MB (pnpm); Linux Go restore ~10-16 s (download 3-7 s + extract).
- The cache API list (`actions/caches`) is blocked by the cloud proxy, so entry ages are not read directly.
- Go build time lost to the stale entry is the audit's number (cross builds 57-80 s vs 17 s; codegen 94 s); not re-measured here (a fresh vs stale `go test -race -run '^$'` A/B needs main saving the new key first).

## Change
- Key `go-<family>-<os>-<arch>-<hash go.sum,go.mod>-<ISO year-week>`; same for pnpm with the lockfile hash.
- Family = input `family`, else from the job id: lint, types (types, codegen), test (`*test*`, go-race, shard, e2e*), else build. No caller edited.
- restore-keys: same family + same hash, same family, the old family-less key, then setup-go/node entries. The first week after merge falls back to the old entry, so no cold start.
- Main restores then saves in its post step; a new week is a primary miss, so main saves one fresh entry per family per week.
- A step after the restore prints `::warning title=go-cache miss|fallback::` (pnpm-cache likewise) for every miss or fallback; an exact hit prints a plain line. Count: grep `go-cache fallback|go-cache miss` in run logs.
- Windows unchanged (nothing restored).

## Does it pay
Low confidence, as the audit says. Gain only if main runs save: main pushes skipped by `same_tree_gate.py` do not run the cache job, so a week with no real main push keeps last week's entry (still a hit through restore-keys, and a warning counts it). Cost: up to 4 families x ~0.7 GB x (Linux, macOS) per live week; two weeks live is about 6-11 GB against the 10 GB repo budget, so LRU eviction could drop warm entries. Check the warning count after a week; if fallbacks dominate or evictions show, drop families to 2.

## After (this PR, dispatch run 48267212875 on 9feabe53, plus the website run on the PR)
- 14 cache restores (Go and pnpm, Linux and macOS, families lint, types, test, build) all printed `::warning::go-cache|pnpm-cache fallback` and restored the old family-less entry (708 MB Go Linux, 788 MB macOS, 59 MB pnpm) at the same speed as before. 0 cold misses, all jobs green.
- No fresh-entry hit or speed gain can show until main runs once this week and saves the new weekly key. So "does it pay" is not proven yet; only that it is safe (no cold start, warnings count fallbacks). Next check: first main CI after merge saves 4 family entries; the PR runs after it must show `go-cache: hit` and shorter cross-build and codegen steps (audit: 57-80 s and 94 s).
- Windows untouched.
