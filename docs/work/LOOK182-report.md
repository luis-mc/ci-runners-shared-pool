NOT READY

# LOOK182 (port P28): Savings, Compare, Run elsewhere

Base: origin/CRSP682-integration (4bfd15e9). Owner answers followed: Q-A9 (rates editor stays in Settings, custom range dropped), Q-A10 (Compare button).

## Built
- `analytics/Savings.tsx`: shared range (`days`), lead, 3 tiles, By repository (links) and By machine panes, Rates used line; today default, custom range, By system removed.
- `analytics/Compare.tsx`: repositories from `getInsightTrends` slowest first, SelectField, Compare button (no auto-load), run-time bars, wait line, By job table, stale note when the range changed.
- `analytics/Elsewhere.tsx` (moved from `jobs/`): `GET /insights/elsewhere`, lead with cost, per job why and Move/Keep fold.
- Words: `savings/words.ts`, `next-version/content.md` + CHANGES, spec R5.119, change note.
- E2E: `docs/work/LOOK182-e2e.patch` (not applied; cloud has no browser gate).

## Tests
Vitest savings, analytics, settings: 228 passed. tsc clean.

## Open
Parity pairs, e2e patch run and 16-layout smoke not run (no browser gate in the cloud).
