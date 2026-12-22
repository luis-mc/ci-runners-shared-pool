---
change: minor
task: LOOK-wsl-ready-probe
---
WSL is read and run as the person signed in at the PC, not as the crsp service account (LocalSystem), where wsl.exe refuses to run; a working WSL2 or Docker Desktop is no longer reported as not ready, and the install steps skip what already works. The words when wsl does not answer: restart this PC, then try again.
