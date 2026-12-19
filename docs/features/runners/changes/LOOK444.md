---
change: minor
task: LOOK444
---
A job's need (workflow service images and step uses) is read at the run's head commit and sent to the container start, which plans its services, database and cache variables from it; the rule A database for each job stays for native runners only (R5.205). The keep_linux_runner text is removed (R5.221 removed; github-integration R5.47, R5.60; web-console R5.202).
