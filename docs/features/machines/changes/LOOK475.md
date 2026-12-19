---
change: minor
task: LOOK475
---
GET /machines/{id}/jobs-model (systems, CI budget, limits at once, what runs now, waiting jobs, WSL); the machine Overview gains the panes In use now and Jobs; the share slider's jobs line reads the model; the share and the Advanced CPUs and memory save job_limits (1 to 64 per system) through PATCH /machines/{id}. D718, D721, D768, D770.
