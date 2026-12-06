# CRSP704 report

Branch CRSP704-console-fixes off main 66ef20f. Draft PR to main.

| Bug | Fix | Test |
|---|---|---|
| 1 finished jobs 400 | `readFinishedJobs`: limit 100, follows `next_cursor`, at most 5 pages (`nowData.ts`) | `nowData.test.ts` (mock refuses limit above 100, 130 jobs read in two pages) |
| 2 no-fit reason | `overview.MarkNoRunner` / `Unplaceable` (`overview/nofit.go`); snapshot reads `RunnerRecordSource`; `GET /overview` calls the same function | `overview/nofit_test.go`, `api/nofit_test.go`, `nowData.test.ts` (line says "No runner has the label ...") |
| 3 return path | `rememberReturnPath` / `rememberedReturnPath` / `forgetReturnPath` in `auth/session.tsx` (sessionStorage, same-origin relative only); Gate stores, SignIn uses it after router state and `return_to` | `auth/returnPath.test.tsx` |
| 4 fold marker | `.ds-pane__fold > summary` is `display: list-item` (marker back). Run page stays folded: owner rule Q-R6 says the extras stay in one folded pane | `extend473.test.tsx` (CSS guard) |
| 5 breadcrumb | `placeWords` de-dups; `placeOf` resolves `/` to the area's first page | `radar/frame.test.tsx` |

Not done: the `job.queued` event job carries no wait reason until the next snapshot (event path unchanged).
