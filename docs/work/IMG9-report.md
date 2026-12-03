# IMG9 report
Status: started 03 Dec (setup).
Steps: 1 canRunContainers fix; 2 per-image state + actions; 3 base image release job; docs; tests.
- step 1 done: canRunContainers uses engine container OS; test added
- step 3 done: release.yml base-image job (GHCR, tag+digest), backend pulls published base else builds local; tests
- step 2 API+agent done: per-image states (in use, building, ready, cached, stale, failed), runImageAction (rebuild, delete_unused), agent ImageAction, additive OpenAPI + proto; Go tests green. Console next.
- step 2 console done: BuiltImages table + Rebuild now / Delete unused on Images and caches; vitest 1275 pass. Docs next.
