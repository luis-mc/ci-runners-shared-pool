---
change: minor
task: CRSP829
---
Run checks again asks every connected agent to look again (up to 3 s) before the checks read their state. A stored offline or no-heartbeat finding of a machine whose agent is seen again shows as OK at once. A fix that does not finish in its limit ends as failed with a reason (Docker or the machine did not answer: restart Docker Desktop, then try again), never as Fixing without an end.
