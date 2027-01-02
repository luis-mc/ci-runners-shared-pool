# CRSP945 report

READY. Draft PR #1197, branch CRSP945-disk-warning, head c9c785ef30496f93f02c8d5a4856eaf803fa2fd7. Not marked ready, not merged.

## Done
- One entry per filesystem (`other_roles`), in the agent: monitor.go `onePerFilesystem`, filesystem_unix.go / filesystem_windows.go, wired in health_wiring.go for real machines only.
- Days until full need 24 h of samples; retention 25 h.
- Doctor title, detail and fix text name all roles and what to remove.
- Design words, machines and doctor specs, change notes. docs_check: 0 errors, 0 warnings.
- No test deleted.

## Tests run
- Touched Go packages (agent, machinehealth, doctor, api, cmd/crsp, store) and console `src/screens/pool` (67 passed).
- Branch gate PASS on c9c785ef (e2e 121 passed).

## Environment notes
- e2e needs Chromium build 1260 and `bin/crsp` (`go tool task build`). The download is blocked; ran with preinstalled 1243 through a symlink folder in PLAYWRIGHT_BROWSERS_PATH. `E2E_CHROMIUM_PATH` alone only skips the download.
- `GOOS=darwin go build ./...` fails in fyne.io/systray (needs cgo), not from this change.

## Not verified
- Nothing run on a real machine (NUC, GameRoomPC).
- Windows filesystem detection: compiled and vetted only. macOS: not run; system and data volumes can still show separately there.
- Agents older than this change still send one entry per role.
