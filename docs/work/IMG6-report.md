# IMG6 + IMG7 report

IMG6 (key + cache)
- `runners.ImageKey`: new `Build` (hash of images.FS linux-base + layers, computed at New: `container.BuildHash`) and `Arch` inputs; `KeyFor` fills them. A one-byte Dockerfile change gives a new key.
- Image labels: crsp.image-key, crsp.version, crsp.build, crsp.arch.
- Disk: `DiskFree`, `DiskFloorMB` (default 8 GiB), `DiskBudgetPercent` (default 20 of free + image size), `KeepImages`. PrepareImage refuses a build below the floor with a reason (`DiskLowError`). `PruneImages` uses `runners.SelectPruneBudget`: never an image a job pool or the persistent pool uses, never a protected (build aside) key. `builder prune --force` after each build.

IMG7 (aside + swap)
- `backend/container/reconcile.go`: `Reconcile` (current / built / swapped / waiting / skipped / failed), failed-key backoff 1 h, `ReconcileAll`, `Rebuild`, `PersistentBuilt`. `refresh.go` generalised: `RefreshPersistent`, swap with the persistent pool's volumes and last caps; StartPersistent refuses while draining.
- Wiring: agent `PoolLayer` actions `rebuild` / `built` (`agent.PoolImageRunner`), `cmd/crsp/poollayers_wiring.go` `linkRebuilder` as `poollayers.Rebuilder`.
- Triggers: console add-layer calls `Rebuild`; `ReconcileLoop` (agent, every 10 min) names the want from the running image labels (layers, extras, arch), so a crsp update, pin move or extras change swaps the pool. Not done: job pools (per repository) are not in the loop yet, only the persistent pool; a scan result that changes a layer set for job pools has no caller that knows the union (open question).

Tests (go test -race): container, runners, agent, cmd/crsp, poollayers all ok. golangci-lint clean on touched packages.
Docs: runners R5.32/R5.33/R5.35/R5.154/R6.4, registry R5.77/R5.78, change notes IMG6, IMG7; docs_check strict 0/0.
