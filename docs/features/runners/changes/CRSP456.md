---
change: minor
task: CRSP456
---
A profile lists the services a job needs (R5.183): postgres, mysql, redis, mongodb or a generic image with its port and variable names. They start beside the job on its own network, with no published port, are health-checked before the steps run, and are removed when the job ends. The new step crsp services-env writes every service's variables to GITHUB_ENV; crsp db-env is unchanged.
