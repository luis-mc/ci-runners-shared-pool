---
change: minor
task: CRSP651
---
A repository whose jobs read the old pool's db.env gets a profile database and a switch pull request that loads it (R5.204): the one pull request moves each db.env sourcing line to a crsp services-env step, gives the repository's profile the postgres service once (a custom profile copied from the standard one), and names jobs with a services: block, which pool runners do not run. The Review gains a database need that warns when the profile has no postgres service. No runner gets a container engine.
