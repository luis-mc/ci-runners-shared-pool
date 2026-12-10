---
change: minor
task: CRSP797
---
Removing an idle pool runner finishes: its check reads its registrations, a second Remove checks again, every step is an event, and a stuck step fails the row with one reason (R5.212).
