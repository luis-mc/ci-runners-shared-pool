# CRSP824 part B report: LOOK509 backend and data layer (CRSP837)

Branch `CRSP824-b-look509-api`.

## Done
1. API: GET /api/v1/runner-registrations and POST /api/v1/runner-registrations/{registrationId}/remove (confirm query, admin), typed schemas in openapi.yaml, gen code regenerated, role rules in api/authz.go, x-cli none (no CLI parity entry needed).
2. Go: runners.ListRegistrations / RemoveRegistrationByID (apps/controller/internal/runners/registrations.go), facts refresh also reads the pool repositories' runner lists; handlers in api/handlers_registrations.go.
3. Repositories Needs you: repos.SetRegistrationNeeds, problem code runner_group_not_granted, wired in cmd/crsp/areas_wiring.go.
4. Console data layer: apps/controller-console/src/api/registrations.ts (+ test); e2e fixture `registrations()` (ten) and default handlers in e2e/tests/web-console/fixtures.ts.
5. Words: RUNNER_WORDS LOOK509 block, content.md "Runner words, LOOK509", CHANGES C111.
6. Docs: github-integration R5.132, runners R5.227, change notes CRSP837.

## Tests
- go test ./internal/runners ./internal/repos ./internal/api ./cmd/... pass; vitest api/registrations.test.ts pass.
- branch gate: see final report.

## Open
- Remove of a registration with a record (not a stray) goes through DeleteOfflineRegistration: it also drops that slot's record for the repository.
