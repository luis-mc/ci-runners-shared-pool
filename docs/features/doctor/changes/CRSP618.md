---
change: minor
task: CRSP618
---
A fix starts only for a current finding: reported by the latest completed run that covered its check, at most 1 hour old, with the same kind, check id and subject id (409 "Run the check again; this finding is old."). The fix audit row is written even after a timeout, and the fix timeout per action matches the agent wait. Manual steps for a full disk now match what Clean up removes.
