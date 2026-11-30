# CRSP456: job services from the image profile (owner decision D200)

Branch `CRSP456-job-services`. You own the profiles/services code in apps/controller and apps/agent (internal/profiles, jobcmd), its contract and docs/features/<runner pool or image profiles feature>/spec.md.
Today: `crsp db-env` (jobcmd/dbenv.go, R5.54) gives a job a Postgres 16 database per pool and writes PG* and DATABASE_URL to GITHUB_ENV. Image profiles (R5.77-R5.80, internal/profiles) have a `services` field that exists but is not run.
Build (owner chose all four):
- A profile lists services. Built-ins: `postgres` (keep today's db-env behaviour), `mysql` (mysql:8; MYSQL_HOST/PORT/USER/PASSWORD/DATABASE and DATABASE_URL-style MYSQL_URL), `redis` (redis:7; REDIS_URL), `mongodb` (mongo:7; MONGODB_URI). Generic: `image`, `port`, and env names; crsp starts it and passes HOST:PORT under the given names.
- Each service starts beside the job on the job's network, no published host port, health-checked before the job's steps run (bounded wait, clear error on timeout), and is removed when the job ends (also on cancel/crash: the cleanup sweep finds leftovers by label).
- The job gets the values via `crsp db-env` generalised: bare `crsp db-env` keeps writing Postgres exactly as today (repositories call it with no arguments, D196); a new `crsp services-env` (or db-env writing every service of the profile; pick one, keep db-env backward compatible, say which) writes all services' variables to GITHUB_ENV. Passwords generated per job at run time.
- Console: Setup > Images profile view shows the profile's services (shared @crsp/ui parts; words in content).
- Tests: unit tests for env writing per service type and the generic one; an integration test with a fake container runtime (start, health wait, timeout, cleanup). Real-Docker tests only if the existing integration tier already runs Docker; follow scripts/ci/go-tiers.json (never raise a limit).
- Spec + change note; regenerate contract if changed.
