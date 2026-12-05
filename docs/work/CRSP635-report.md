# CRSP635 report
Plan: CRSP634. Branch CRSP635-pool-volume-scope off origin/main, draft PR #785.

Done (pushed):
- own-volumes.sh: scoped owner step (top folders + shared small folders non-recursive; one runner's two folders recursive only when top owner is wrong; layers never as a tree; FAILED|name|reason lines, exit 0).
- check-runner.sh: detect damaged runner state, set aside to .damaged, .lost marker, busy runner left alone.
- add-runner.sh: left-over folder (no entry file, no .lost) moved to .damaged, fresh copy.
- add-layer.sh strips setuid/setgid; foreign-owner layer/apt folder renamed aside; layer-state reports it as adding.
- Backend: ownVolumes (stdin script), check-before-act in repair, scoped add, heal and swap use it, SetAsidePersistent, PersistentFolders; wire field SetAside on RunnerResult (proto regenerated).
- runners: freeName (folders + max+1 fallback), audit runner.state_set_aside, plain failure text.

Open: console AddRunners (plain sentence + Repair and try again), docs, CI container step.
Deviation: no `new=1` flag (would need a wire field); add-runner.sh decides by entry file / .lost marker. Folder listing only reaches controller-local pool; a remote agent falls back to max+1 (agent link has no folder message).
