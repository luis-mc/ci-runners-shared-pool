# LOOK221 report: filters collapsible on phones (D362)

Status: started 07 Dec. Branch `LOOK221-collapsible-filters` from `LOOK219-mobile-lists-menu`, draft PR to `LOOK145-prototype-review`.

## Plan
- Shared part: `packages/ui/src/components/FilterBar.tsx` (`ds-filter-bar`), used by every list page with filters.
- At <= 699 px: one line "Filters · N" button + result count, chips of active values; button opens the controls in place with Clear all and Done.

## Steps
- [ ] Step zero: setup, branch, draft PR
