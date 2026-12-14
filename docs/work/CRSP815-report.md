# CRSP815 report

Task: the ephemeral container demand matcher accepts the size labels the scheduling spec supports (R5.67, R5.67a).

## Done
- `demand.MatchSize` accepts `cpu=N`, `ram=N` (reuses `sizelabel.Parse`) and class names small/medium/large/xl (class table R5.89). `Match` keeps its signature.
- Runner carries cpu=/ram= labels of the asked size, so the container backend caps follow (never above machine caps).
- `Host` carries pool room (pool size, else reported); a size above it waits with "machine X has N CPUs, the job asks for cpu=M".
- `runners.ValidateLabels` accepts class names.
- Tests: demand/sizelabels_test.go, runners/sizeclass_label_test.go, cmd/crsp Hosts test. No existing test changed.
- Spec: scheduling R5.67a, runners R5.36, change notes.
