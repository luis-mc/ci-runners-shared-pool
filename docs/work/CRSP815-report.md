# CRSP815 report

Task: the ephemeral container demand matcher accepts the size labels the scheduling spec supports (R5.67, R5.67a).

## Plan
1. Accept `cpu=N`, `ram=N` and size-class labels in `demand.Match`; refuse malformed values with a clear reason.
2. Pass the asked size to the container CPU and memory caps; class ceiling and memcap rules (R5.90, R5.95) still apply; a size above the machine budget waits with a reason.
3. Go tests.
4. Scheduling spec, change note, generated docs.

## Status
- [ ] 1 matcher
- [ ] 2 caps
- [ ] 3 tests
- [ ] 4 docs
