# CRSP813 report: runner count box on Add runners

Status: code saved as patch, waits for the two label tests (docs/work/CRSP813-impl.patch, made against d015b4d8; `git apply` it, then change the two tests below). Full e2e and the other gate steps passed with it; only unit-ts failed, on those two tests. Branch CRSP813-runner-count, based on origin/main.

## Existing tests that break because the behaviour must change (D629)

Not changed. Waiting for the owner's answer through the orchestrator.

| Test | Old expectation | New expectation |
| --- | --- | --- |
| `apps/controller-console/src/screens/firstrun.test.tsx` > Add runners (findings 10, 11, 12) > asks System, Machine, Number and Labels, and no repository (D31) | `screen.getByText('Number of runners')` | `screen.getByText('Runners to add')` (persistent label, LOOK365 / owner D638) |
| `apps/controller-console/src/screens/runners/Kinds.test.tsx` > Add runners: kind (D93, D94(b)) > chooses Ephemeral while a public repository uses the pool, with the ceiling | `screen.getByLabelText('Most ephemeral runners at once')` | `screen.getByLabelText('Most at once')` (ephemeral label) |

Only the label words differ; nothing else in those tests changes.

## Open decisions (default taken)

- MachineRunners inline add (`AddRunnersInline`): it has a four-button choice (1 to 4) and a fixed `MAX_RUNNERS = 8`, not a count box. Making it follow runner-fit is a bigger change (a different control, a new max). Default: left as it is.
