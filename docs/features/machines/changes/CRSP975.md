---
change: minor
task: CRSP975
---
crsp no longer writes .wslconfig or restarts WSL by itself: the agent only reads the cap, writing it needs the owner's approval, and the Docker disk compact on Windows waits for Compact now (R5.105, R5.58, R5.66).
