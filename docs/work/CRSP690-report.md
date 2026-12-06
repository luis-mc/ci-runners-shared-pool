# CRSP690 report

Head of CRSP677-integration: 781c7c74. CI run 47589657760 fixes:

1. hookserver_test.go: macOS t.TempDir() path over the 104-byte unix socket limit. Tests use a short MkdirTemp dir (/tmp on darwin), removed in t.Cleanup. Production default /var/run/crsp/agent.sock is short.
2. Repositories.panes.test.tsx: test opened `/setup/pool/octo/app`, a route that does not exist; neighbours use `/setup/repos/octo/app`. Address fixed, no code change.
3. lancache: TestAptRefusesOtherHostsAndBadPaths had no AptUpstreams override. The `/../` path is cleaned by the mux and redirected to an allowed path, which fetched the real archive.ubuntu.com (80+ s here, over the 10 s unit limit in CI). The test now points that host at the fake upstream (1.2 s).
4. T2 warning: last code change in the spec's paths was a one-line routing test; spec still matches. Verified via docs_fold note (CRSP690) and docs_index build.

Tests: go test -race agent, lancache; vitest Repositories.panes.test.tsx; docs_check --strict 0/0; pre-push passed.
