# LOOK160 report (port plan P8: machine fields and actions)

- Branch LOOK160-machine-fields off origin/main (7f82ba24).
- Built: table fields on GET /machines and GET /machines/{id} (agent_version, worst_disk_used_pct, problem, state_since, state_reason, os_label, hardware, limits); POST drain/extend and POST reach; stubs_p8.go removed.
- Owner questions: Q-M5 followed (no reconnect-via-peer button; Reach tries the agent link, and a peer only when Options.Reach is wired); Q-M8 followed (state_reason names planned restarts; offline says "no heartbeat", no time).
- Tests: go test -race api, machines, machinehealth, audit, recovery, cpucap, cmd/crsp green; golangci-lint 0 issues on api, machines, audit.
- Limits write: through the existing PATCH settings fields (gate_max_wait_minutes, cpu_cap_pct, job_slots, pause); the contract adds no new write field.
