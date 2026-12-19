---
change: minor
task: LOOK476
---
The agent writes the WSL memory and processor cap to .wslconfig from the share (only the keys crsp owns, with a backup and an atomic write) and restarts WSL only when the PC is idle; the machine policy carries wsl_cap and the Settings tab shows one line under the share slider (R5.105, D769).
