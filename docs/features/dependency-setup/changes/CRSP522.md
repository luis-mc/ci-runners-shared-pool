---
change: minor
task: CRSP522
---
The container backend can add the browsers layer to a running persistent pool: files unpacked into /deps without root, then each runner restarted with its new env file one at a time, only when idle (runners R5.32).
