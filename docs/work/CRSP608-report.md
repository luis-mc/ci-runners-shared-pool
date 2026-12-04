# CRSP608 report (Doctor fix engine, RELEASE-107)

Status: started. Base origin/CRSP601-integration.

## Plan
1. internal/doctor/fixes: allowlist, runner, audit, rate limit, re-check, progress.
2. Manual steps by OS and capacity hint on findings.
3. Replace the 501 stubs: POST /doctor/fixes, GET /doctor/fixes/{id}, POST /doctor/leftovers/remove.
4. Go tests (-race), spec note.
