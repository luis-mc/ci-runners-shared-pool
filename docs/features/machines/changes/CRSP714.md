---
change: minor
task: CRSP714
---
The Windows Docker read keeps to one call in flight with a hard 8 s limit and a growing wait while WSL does not answer; the machine says Docker cannot be read meanwhile (R5.18).
