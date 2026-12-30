---
change: minor
task: CRSP858
---
On Windows the cache folder is C:\ProgramData\crsp\cache (not the SYSTEM profile Docker Desktop cannot mount); the old folder is moved; only SYSTEM, Administrators and the signed-in user who runs Docker Desktop get rights (never BUILTIN\Users); with nobody signed in or an unusable folder the pool start says why in plain words. (R5.43a)
