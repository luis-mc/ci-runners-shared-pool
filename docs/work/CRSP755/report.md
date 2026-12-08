# CRSP755 report
Status: code, tests, spec and note done; pushing.
- refresh.go swap reads old pool caps (persistent.go persistentCaps) and keeps them when the controller remembers none.
- Tests TestSwapKeepsThePoolCaps, TestSwapPrefersTheKnownCaps; first fails without the fix.
- Spec: operations R5.178, change note CRSP755.
