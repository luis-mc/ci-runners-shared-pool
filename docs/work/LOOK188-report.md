READY

# LOOK188 (port P35): Size and backends

Base: origin/CRSP682-integration (4bfd15e9). Q-S6 followed by recommendation (owner has not answered).

Built (`SizePage.tsx`): Good for column per class (`good_for`), runs-on size hint, Backends as read-only counts with a line pointing to the machine page, Cost table as a folded pane that opens on `#cost-table`.
JobSizes.tsx: unchanged (its link to `#cost-table` still works).
Tests: SizePage + JobSizes vitest 14 passed. docs_check 0/0.
E2E: patch at docs/work/LOOK188-e2e.patch (design-layout.spec.ts fixture gets good_for). No ux-table-cells sizes case exists on this base. Not run (no cloud gate).
Not done: parity pair screenshots (no prototype run in the cloud), route move to /setup/pool/sizes (P38).
