# LOOK151 report

Research and proposal only, no code. Branch LOOK151-setup-research off LOOK145-prototype-review; draft PR #814 into LOOK145-prototype-review.

## Status
- [x] doctor-map.md: every controller check (94) and prototype Doctor check (44 kinds) and problem (11 kinds) mapped to its element
- [x] setup-today.md: prototype and console Setup routes, panes, where a repository/machine/runner appears, 8 hard-to-follow points with CORE ids
- [x] proposal.md: two-element Setup (Repositories, Machines > runners), Pool settings on the hub, problems on their element, Doctor as the one list; 7 wireframes, routes, moves, decisions, 9 open questions

## Mapping numbers
- Controller: 94 checks. Machine 48, Repository 20, Runner 16, Pool 10, None 0. Repo/machine/runner = 84 (89%).
- Prototype checks: 44 kinds. Machine 14, Repository 8, Runner 6, Pool 16. Repo/machine/runner = 28 (64%).
- Prototype problems: 11 kinds. Machine 5, Runner 3, Pool 2, None 1. Repo/machine/runner = 8 (73%).
- Answer: yes, Doctor is mostly about repositories and machines/runners.

## Found on the way
- Console Doctor rewrites `/repositories/{id}` to `/setup/pool/{id}`, which no route answers (dead Open link).
- 23 controller findings link to the `/runners` list, never to the runner.
- Prototype still has redirects (`/settings/cloud`, `/pool/visual`, `/pool/runs/:id`, `/pool/jobs/:id`, `*`).
- D63 ("Pool setup" tab holds Repositories) is contradicted by the owner's new ask; flagged in proposal section 7.

## Checks
- docs_check: 1 error G1 (docs/architecture/decisions.md stale) also on the base branch without this change; not touched (generated file).

## Notes
- The docs/work files are the deliverable of this task, so they stay in the PR (base is the prototype review branch, not the default branch).
