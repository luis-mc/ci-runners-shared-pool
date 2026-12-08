# CRSP779: make RELEASE-131 CI green (PR #933, head 0a7fc590)

Fix forward on `CRSP744-integration` itself (the RELEASE-131 join, PR #933). Work on a branch `CRSP779-r131-ci-fix` from `origin/CRSP744-integration`; push it first. When green locally, fast-forward push it to `CRSP744-integration` (`git push origin CRSP779-r131-ci-fix:CRSP744-integration`). If that push is refused, leave the branch and say so. No new PR.

CI runs on 0a7fc590 (workflow runs 48128325347 CI and 48128325333 dev-standards; read logs with `gh run view <id> --log-failed`):

1. Codegen drift: `apps/controller/internal/store/sqlcgen/models.go` differs from the regenerated file (the run_number migration was renumbered to 00061 at the join). Run `go tool task codegen` and commit the result.
2. Docs check (strict), 4 warnings T2: docs/features/{cli,dependency-setup,github-integration,runners}/spec.md say code changed after the doc was last touched. Check each against the joined code; update the spec where it is now wrong, else record that it was verified as docs_check expects (read scripts in the luismc-docs plugin or `docs_check.py --help`). Add a change note per spec changed.
3. e2e failures (fix the code or the spec so it tests the joined UI; never skip, rename, move or delete a spec):
   - ux-routes.spec.ts:143 `ux: <route> (<state>)`: /analytics (data), /analytics/failures (data), /analytics/compare (data), /analytics/charts (data), /analytics/elsewhere (empty, data, stress), /analytics/suggestions/:id (data), /doctor (data), /jobs (data), /runs (data)
   - help.spec.ts:115 Help topics inside the frame, no sideways scroll at 360 px (/help/what)
   - exports-stop.spec.ts:19 Audit log Export file name (UX-39)
   - pool-setup-row-links.spec.ts:5 Pool setup row opens its repository page; unmet need links to #needs
   - update-window-time.spec.ts:48 and :87 From and Until boxes share edge and height
   Rerun only these files and the touched unit suites; then the full gate.

Gate: the Cloud e2e recipe in `docs/work/agent-common.md` (notes branch), then `branch_gate.py --base-ref origin/main --no-publish` in the background. Report `docs/work/CRSP779/report.md` on your branch, pushed after every step. Final message first line READY or NOT READY.
