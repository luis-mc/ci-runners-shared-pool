# LOOK142 report: prototype run and job pages

Branch LOOK142-proto-runs off LOOK119-ci-run-prototype. Draft PR #773 into LOOK119-ci-run-prototype.
Files: apps/ci-run-prototype/src/runs7.tsx (new), store.ts (R7_* demo data), main.tsx (routes), screens.tsx (one Moments line), analytics6.tsx (one More row), proto.css (p7- log viewer classes, tokens only). setup6.tsx and ui6.tsx untouched.

## Screens (port 5290; add &pause=1 to hold timers)
| Screen | URL | CORE |
|---|---|---|
| Run failed: failure first, graph with matrix, re-run, stop, annotations, artifacts, summaries, cache | /pool/runs7?preset=runfail | 1,3,4,5,7 |
| Job failed: card, log viewer, search, resources + size hint | /pool/runs7/8141/jobs/test-24 | 1,2,3,4,5 |
| Job running: live log, follows tail, pauses on scroll up | /pool/runs7?preset=runlive | 1,3,5 |
| Run waiting: seven jobs, one per wait reason | /pool/runs7?preset=runwait | 3,4,5 |
| Job waiting: reason and one next action | /pool/runs7/8143/jobs/w-fork_approval | 3,5 |
| Run passed | /pool/runs7?preset=runok | 1,3 |
| Commit checks | /pool/runs7?preset=checks | 1,3,4,5 |
| Run notices: list entries and desktop toast | /pool/runs7/notices | 1,3,5 |
| Analytics > Run failures (one More row) | /analytics/failures | 1,3,7 |

## Checks
- typecheck, build: pass. eslint: no errors in my files (other errors in analytics6, help6, screens, setup6 were there before).
- Dev run: no page errors; two 404s for a resource at 1300 px (not from these pages).
- Analytics > Run failures reports a horizontal scroll at 393 px by scrollWidth; no element sticks out when probed. To look at in review.

## Notes for the owner
- No e2e spec added (prototype, never shipped). Docs: none, prototype only.
- Not done: per-step search link copy button (the line number is a link to ?line=step:line).
- Re-run and Stop write an audit row only; nothing goes to GitHub (D222).
