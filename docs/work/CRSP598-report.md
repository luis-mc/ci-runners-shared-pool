# CRSP598 report

Settings > Updates shows when the running version was installed.

- Source of installed_at: the update service (apps/controller/internal/update/service.go) saves `installed.json` {version, installed_at} in the update work folder on start, only when the saved version differs from the running one. Time is the completed update's result.json time when it is for this version, else now. No store migration (the lifecycle state lives in the work folder, not the DB).
- API: `installed_at` (nullable date-time) on LifecycleStatus; Go and TS codegen regenerated.
- UI: `installed` prop on the shared UpdatesCard Facts; `Installed` / `Not recorded` words.
- Tests: go test -race update/..., api (pass); vitest console UpdatesLifecycle + lifecycle api (28 pass), ui lifecycle (53 pass).
- Docs: change notes web-console and operations; design-system next-version content + CHANGES.
