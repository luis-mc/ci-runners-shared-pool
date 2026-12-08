# CRSP767 rerun 2 (08 Dec 15:15, owner away: "do not block agents")

Your blocker is gone: CRSP753-ui-sync (head 1e03ca3e9, READY, full e2e gate PASS on 706c7025) now has the D429 guard change (`.ds-page-header__live` skipped in `e2e/tests/web-console/ux-guards.ts`) and the D395 spec updates that fixed the base failures.

Steps, push after each:
1. Continue branch CRSP767-screens-parity (draft PR #927). `git merge origin/CRSP753-ui-sync`; resolve conflicts keeping both sides' intent (753 owns packages/ui and the guard; 767 owns the screens).
2. Re-apply the spec changes from your last run (local commit 114297a7 is gone with that container): the patch is commit 14fc43c2 on this branch's history or the report; commit them as spec files (never a patch, never skip, rename or move a spec). Prettier the touched specs.
3. Follow the Cloud e2e gate recipe in `docs/work/agent-common.md` on CRSP590-work-notes, including its last paragraph: build bin/crsp with `go tool task build`, golangci-lint v2.15.0 first on PATH. Run `branch_gate.py --base-ref origin/main --no-publish` in the background; wait with run_in_background, not sleep.
4. Any failure still left: fix it if it is this branch's screens; if it also fails on a clean CRSP753-ui-sync build, fix it on this branch anyway (owner: do not block) and list it in the report.
5. Push, update the report, final message first line READY or NOT READY.
