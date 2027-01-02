# CRSP956, CRSP961, CRSP962: checks tab, permission line, one grant (prototype)

Status: NOT READY as a pushed branch. The prototype is built and shot, but `CRSP956-prototype` on GitHub is still at main. Its source is `prototype-source.patch` here.

## Why the branch is not pushed
The pre-push hook wants a passing gate. The gate lints the whole repository, and the prototype app (brought from `review-1207`, never on main) fails it: prettier on 290 files, 72 eslint errors. Fixing that is a mass edit of the imported app; ignoring it would weaken lint. Neither was done. No `--no-verify`.

## Rebuild
1. `git switch -c proto origin/main`
2. `git checkout origin/review-1207 -- apps/ci-run-prototype`
3. Apply `docs/work/CRSP929/prototype-source.patch` (branch `CRSP929-work-notes`) with `--include='apps/ci-run-prototype/*'`
4. `git apply docs/work/CRSP956/prototype-source.patch`
5. Node 24, `pnpm install --no-frozen-lockfile` (main's lock has no prototype importer), `pnpm --filter ci-run-prototype dev --port 5292`

## Try it
Timeline > run "RELEASE-42 ... #777" > tab Checks. Review bar: *GitHub access* (No permission, Partly granted, Granted, Recheck running, Recheck failed) and *Signed in as* (Owner, Viewer). Moment "Failure" matches the shots. Layout: Radar only.

## Done
- CRSP961: Checks is a Run page tab after Info. "Checks for PR N", PR title under it, CI result, then the permission line, then the table. Latest run per workflow. `/runs/checks/<sha>` opens the tab. The "all checks of" link in the run lead is gone (the tab replaces it). Check links keep `?tab=checks`; Back and Run Summary return to the tab.
- CRSP956: one line under the CI result, one primary, Hide for admins (kept per set of missing permissions). Guide: plain headline, each permission with Read-only or Read and write, one step at a time, recheck every 5 s and on return to the tab, link to send for a non-admin.
- CRSP962: What happened comes from the jobs of the run, so the tab works without Checks access.

## Permissions (one request)
| Permission | Access | Today |
|---|---|---|
| Checks | Read-only | new |
| Commit statuses | Read-only | new |
| Contents | Read and write | read; write was optional |
| Pull requests | Read and write | optional |
| Workflows | Read and write | optional |
| Actions, Administration, Variables | Read and write | held |
| Metadata | Read-only | held |
| Organization runners | Read and write | held (organization accounts only; not in the demo guide) |

This replaces R5.23 "exactly these" and CRSP640 "optional, asked on first use". Confirm before the port.

## Choices to confirm
- "needs permission" shows only where the permission would fill the cell (a check named by branch rules that crsp cannot read; a failed or cancelled job with no step). Passed rows stay empty.
- The line is one line at 1300 px; it wraps to about three at 360 and 393. The fourth tab wraps to a second row on a phone.

## New words
Listed in the patch, `docs/design-system/next-version/content.md`, section "Run page Checks tab and GitHub access". Tab: Checks. Line: "crsp needs N more permissions on GitHub." / "Ask an admin." Buttons: Grant permission, Get the link. Guide: "GitHub access", "Give crsp the access it needs on GitHub", "You do this once. crsp asks for everything it needs in this one change.", Read-only, Read and write, granted, missing, "Step N of M", "Only an owner or admin can do this. Send them this link.", "Link to send", "Checking GitHub.", "Could not check GitHub.", "Done. crsp has all the access it needs." Cells: "needs permission", "Running now", "Waiting for a runner", "Skipped", "Failed at step N, name". Result: unknown, "merge state unknown", "checks still running".

## Shared parts
GithubGrant (rewritten), GrantLine (new, in the same file), Message, Button, ExternalButton, CodeBlock, Steps, Facts, Status, Stack, Cluster, Dialog, Pane, Table, Tabs, Text, TextLink. SelectField for the review bar only.

## Port plan
Start from PR #1198 (CRSP954, CRSP955).

| File | Needs |
|---|---|
| `packages/ui/src/components/Grant.tsx` and its tests | New guide, GrantLine, words. Give the Hide button a name that fits (today "Hide this problem"). |
| `apps/controller-console/src/screens/GrantGuide.tsx` | Full permission list, `allowed`, share link, own "asking" flag during a recheck. |
| `screens/crsp/pool/run/RunPage.tsx`, `common/runPageWords.ts` | Checks tab. |
| `screens/crsp/common/crumbs.tsx`, `common/paths.ts`, `screens/jobs/runWords.ts` | Drop the checks link and its unused props; point `checksPath` at the tab. |
| `screens/runs/ChecksTab.tsx` (new), `ChecksPage.tsx`, `checksWords.ts`, `checks.test.tsx` | Tab body; old address redirects. |
| `shell/Shell.tsx` | Remove the `/runs/checks` crumb words. |
| `screens/doctor/AppPermissionFix.tsx` | Still draws its own two steps: move it to the shared guide (not done here). |
| `apps/controller/internal/runctl/checks.go` | Latest run per workflow (by run and attempt), note from the stored failed step, `unknown` state and `needs_permission` from the required check names. |
| `packages/contract/openapi.yaml` | `unknown` state, `needs_permission` on a check. |
| `internal/doctor/checks/githubapp.go` (`RequiredPermissions`), `internal/auth/manifest_test.go`, grant API | The one permission set. |
| `docs/features/github-integration/spec.md` (R5.23), `web-console/spec.md`, e2e `ux-routes` | Follow. |

## Checks
- Link crawl by clicks only, 1300 and 393 px: overview, run, Checks, guide, check's job, Back, Summary, Info, Checks, Hide, each access state, viewer. No page errors.
- Screenshots at 360, 393, 1300: no sideways overflow, no console errors.
- Demo API: the commit with a re-run returns only the re-run (2 rows); old address redirects.
- Prototype typecheck and vite build pass (six old type errors fixed, types only).
- Design: CORE-1 to CORE-5 checked; CORE-6 one step at a time in the guide; CORE-7 no new cards. Design system next-version.

## Not verified
- Nothing ran against real GitHub: button names on GitHub's App and installation pages, real recheck after acting, real durations (the 250 h fault is the ×1000 fix of PR #1198).
- The failed job's error text in the granted state is demo text.
- Other places that use the grant guide (repositories, job log, re-run and stop dialogs) get the new guide; not shot.
- gitleaks was not installed on the first commits' hook run; the gate's gitleaks scan (8.30.1) passed on the prototype commits.

## Screenshots (`shots/`, each at 1300, 393, 360)
`none`, `partly`, `granted`, `viewer`, `hidden`, `guide`, `guide-partly`, `guide-accept`, `guide-running`, `guide-failed`, `guide-granted`, `guide-viewer`.
