# Draft PR comment (not posted; owner rule: comments stay drafts)

CI `checks` fails in `scripts/design/action-bar.test.ts` (UX-71: a primary button outside the shared ActionBar).
- This PR's own hits (services217.tsx 2, pages217.tsx 4) are fixed in the latest push: those buttons are now default buttons.
- The rest are in files this PR does not change (analytics6, research/research, runs7, screens, setup6, setup8, ui6) and are identical on LOOK145-prototype-review, so the base fails the same way. They belong to the prototype branch owner (LOOK214-216 own some of these screens).
