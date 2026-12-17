---
change: minor
task: LOOK435
---
Runner group: crsp sets allows_public_repositories once when a public repository is turned on, and never widens the group's visibility (D785). Pull requests from forks of a public repository run on GitHub-hosted runners (D798); routing carries the rule and a fork-safe runs-on expression.
