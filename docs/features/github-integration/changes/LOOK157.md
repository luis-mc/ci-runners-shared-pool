---
change: minor
task: LOOK157
---
The controller reads the run title and actor from the REST runs list and from the workflow_run webhook (parsed, not yet subscribed by the App manifest), and reads a run's artifacts and check-run annotations, and gives GitHub's short-lived artifact address. Details in observability R5.79.
