---
change: minor
task: CRSP975
---
The Docker disk compact is not started by itself on Windows, because it restarts WSL; it waits for Compact now (R5.52, R5.58).
