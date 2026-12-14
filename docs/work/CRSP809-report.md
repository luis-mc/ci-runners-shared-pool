# CRSP809 report (work in progress)

Remove a runner as a wizard on the removal plan API of CRSP810.

- Wizard part: `skipped` row status, `kind: 'danger'` on the primary (packages/ui, with test).
- Console: `/pool/runners/<id>/remove`; runner page line; list word; removed runner's address shows Done.
- Docs: design-system next-version (components 4, content, CHANGES C-CRSP809-1), web-console and runners notes.

Decisions taken (API differs from the brief): start and retry are `DELETE /runners/{id}?confirm=true`, Confirm items come from the 409 `needs_confirmation` of `DELETE` without a yes (no POST /removal, /resume).
Existing tests broken by the change: none.
