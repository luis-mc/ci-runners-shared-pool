# CRSP606 report (RELEASE-107, port T8)

Runner pause, resume, drain: POST /runners/{id}/pause, /resume, /drain.

Plan: `paused` state on the runner record (records are JSON documents, no schema change); pause and drain stop the listener through the agent's ListenerControl, resume starts it; admin role; one audit row each; replace the 501 stubs in `internal/api/stubs_runner_control.go`.

Status: started.
