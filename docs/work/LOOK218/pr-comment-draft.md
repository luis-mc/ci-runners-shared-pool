Draft PR comment for #904 (not posted: repository rule, comments stay drafts).

CI on d7f34187: CI green, website green, dev-standards red on one test, `scripts/design/action-bar.test.ts` ("no new primary outside the action bar"). The failure is not from this PR:

- The base `LOOK145-prototype-review` already has 8 prototype breaches that are not in `action-bar.known.json`: analytics6 1, research 3, runs7 1+2, screens 1, setup6 3, setup8 7, ui6 1. The scan was run on the base tree.
- This branch has 7 of them and adds none. setup8 went from 7 to 4 and analytics6 went to 0.
- LOOK215 and LOOK217 failed dev-standards with the same assertion (7 and 8 entries).

The other dev-standards failure, G1 (stale `decisions.md`), came from this PR: it was generated with an older luismc-docs than the CI pin. It is fixed in d7f34187 by regenerating with the pin `db9a623`.

Proposed fix, owner's call: one change on the base that either moves the prototype's primaries into `ActionBar` or adds the prototype entries to `action-bar.known.json` (the list is a ratchet).
