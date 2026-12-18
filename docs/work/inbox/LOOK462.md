# LOOK462: round 2 (18 Dec 00:55)

Your branch passed alone, and I joined it into LOOK462-integration (it also carries LOOK429). The ready PR is #1082, head f86dc276. Its full CI (run 50139664158) failed 7 e2e tests, all about the repository page, which LOOK429 changed:
- flows-repos.spec.ts:127 The repository policy asks first before public forks are allowed (locator.check timeout after the dialog)
- pool-setup-row-links.spec.ts:5 a Pool setup row opens its repository page; an unmet need links to #needs
- repository-github-tabs.spec.ts:55 one page with every part open, also by an old ?tab= address, at 360/393/1300 px ('More' not found)
- repository-job-database.spec.ts:34 A failed save says so, and Cancel puts the rule back (locator.check timeout)
- repository-job-database.spec.ts (the save test): `rule` not found, 'Unsaved changes (1)'
- repository-github-tabs: a part scrolls to that part (toBeInViewport)

Do this:
1. `git fetch origin LOOK462-integration && git checkout -B LOOK462-r175-ci-fix2 origin/LOOK462-integration`. Push it straight away and open a draft PR to main titled 'LOOK462: RELEASE-175 CI fix 2'.
2. Read LOOK429's change (`git log origin/main..origin/LOOK462-integration`, PR #1078) and its decisions. For each failure, decide which applies:
   - The spec is stale because of a recorded decision: update it (D693) and list it in the PR body as test, decision, old -> new.
   - LOOK429 has a bug: fix the app.
   - Unexplained: write it in the PR body and stop.
3. Run every spec under e2e/tests/web-console that touches the repository page, then the full gate: `branch_gate.py --base-ref origin/main --no-publish --timeout-minutes 80`, in the foreground with a timeout.
4. Push. Set the PR body to Status: READY. Do not open a ready PR and do not merge: the orchestrator joins your branch.
Never skip, quarantine or add to a known list.
