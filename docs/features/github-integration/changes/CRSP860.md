---
change: minor
task: CRSP860
---
The needs scan (R5.118) also reads the scripts the workflow run steps call (two levels, through the GitHub API) and stores the tools they call and the apt packages that give them (Record.Tools, Record.ToolPackages); ToolPackages(repo) gives the set from the stored scan.
