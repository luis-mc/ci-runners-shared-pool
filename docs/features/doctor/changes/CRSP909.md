---
change: minor
task: CRSP909
---
A fix lock no longer stays held: a fix that hangs is given up at its time limit and fails, a hold older than the action's time plus one minute is taken over by the next fix, and a fix refused because a machine is held names the fix that holds it and since when.
