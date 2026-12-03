# IMG9 report
Status: started 03 Dec (setup).
Steps: 1 canRunContainers fix; 2 per-image state + actions; 3 base image release job; docs; tests.
- step 1 done: canRunContainers uses engine container OS; test added
- step 3 done: release.yml base-image job (GHCR, tag+digest), backend pulls published base else builds local; tests
