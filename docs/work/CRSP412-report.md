# CRSP412 report (try 2): console UX review

Status: IN PROGRESS (started 2026-11-29).

## Plan
1. Mock the endpoints the e2e mock does not answer (review-fixtures.ts, PR body only).
2. Visit every App.tsx route at 360, 393, 1300 px in Terminal Green (dark), Phosphor light, Tokyo Night dark; measures + axe.
3. Findings table; fix pages to current rules with packages/ui parts; proposals in next-version only for new rules.

## Progress
- Setup done; harness in test-results/review (not committed).
- Discovery: 18 endpoints unanswered; /api/v1/events answered 404 by the catch-all (live updates paused banner on every page).

## Findings
(filled as the review goes)
