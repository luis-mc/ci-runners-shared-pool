---
change: minor
task: CRSP873
---
The Linux base image holds the pinned Docker command line, buildx and compose, and a new daemon image (rootless Docker, one subordinate id block for every uid of the pool's id range) is built with it and published with each release (R5.231).
