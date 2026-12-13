# LOOK356 report

Base: Release B (LOOK346-integration, d6f31243d). Draft PR #1020.

## Questions foreseen (safe default taken; nobody can answer this session)

| # | Question | Default taken |
|---|----------|---------------|
| Q1 | The snapshot RepositoryPage is `head + ElementProblems + "Its runs" pane + rest`. The console has tabs plus Overview/Facts parts (LOOK233). Keep which parts? | One page, no tabs, every part open, nothing dropped: head, problems, Overview panes (where jobs go, live checks, rollout, repair), runs-on PR, job sizes, policy form, routing facts, packages, image profile, advice, facts. One Save bar for the form. |
| Q2 | D599: live data removed from Setup pages. Repository page "Its last jobs" and "Live" line, list "Jobs today". | Removed from the list (Jobs today column, `useRepoActivity`). On the repository page the live line and the jobs pane/jobs count facts are removed; no See-it-in-Pool link (D599). The "Its runs" links of the snapshot are kept as plain links (not live data). |
| Q3 | Tab-anchors: old `?tab=` ids move to `#anchors`. Which ids? | `#needs`, `#runs-on-pr`, `#hosted-fallback`, `#rules`, `#runners`, `#advice`; `?tab=` is ignored. Callers (check.tsx, tests, e2e) updated. |
| Q4 | List: Remove column. | Gone. One button per state: Fix / Turn on / quiet (default kind) Turn off. Add a repository stays the one primary via ActionBar? Snapshot has no ActionBar and no More section: the GitHub access link under the list replaces them (LOOK328). I keep the bulk `RepositoriesList` More section NOT (snapshot has none); nothing is dropped from the page because bulk on/off stays at Change pool wizard. Open decision O1. |
| Q5 | Filters in ViewFrame (`fullScreen={false}`), search + state chip. | As snapshot. |
| Q6 | Words: `removeTitle` etc become "Turn off a repository" and new `accessLink`, `accessHint`, `turnOff`, `removeFacts` tail. | Port snapshot words; listed under "For LOOK357". |
| Q7 | Existing tests that assert tabs or Remove column/Jobs today. | Rewritten to the one-page design; each listed in the final report. |
| Q8 | e2e specs: AGENTS common note says never commit specs, later note says commit them and run the gate. | Later note (08 Dec) wins: specs committed; cloud gate recipe used. |

## Open decisions

- O1: bulk "More" section of the list (turn several on or off at once, org pools, runs-on PR, GitHub sync notes). Snapshot list has none. Options: keep MoreSection / drop. Default: keep it reachable (drop nothing, D597 spirit), under the access link. Revisit if the owner says otherwise.

## Progress

- Step 0 done: branch from origin/LOOK346-integration, draft PR #1020.
