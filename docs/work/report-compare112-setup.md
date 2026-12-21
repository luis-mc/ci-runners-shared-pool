# Report: compare112 setup (LOOK-compare112-setup, PR #1110)

Status: built, local tests green; gate and push at the end.

## Per slug
- home (F): no change. Every word the report lists as missing in the console (running, needs a look, Disk no data, busy, idle) is already in OverviewPage.tsx and overviewData.ts; the gap is the demo data (8 machines, 15 runners) against the real pool (1 machine, 0 runners).
- pool-configuration-github (F): the pane "The App" is named "GitHub App" (setup/GithubMore.tsx). The console keeps its extra panes (repositories, webhooks, permissions, people).
- pool-configuration-images (F): no change. ImagesTab.tsx already has the sortable columns Image, Key, State, Size, Pulls 7 d, Used by, Build, Scan, More; the page showed none only because the real registry holds 0 images.
- pool-configuration-sizes / where / hosted (F, recommendation: keep): no change.
- pool-configuration-aws (P): new AwsPage.tsx (Note while AWS is off with Open Where jobs run, lead, AWS pane, Limits pane with Cancel and Save, AWS machines now). The old Cloud overflow form (When, Where jobs go now, Minutes and money, Order, GitHub-hosted runners and AWS EC2 runners panes) is removed with CloudOverflow.tsx and settings/Overflow.tsx; the places model (placesApi) already edits the AWS place from Where jobs run, and the AWS tab edits the same fields.
- pool-repositories (P): rows not on the pool have a tick box (shared Table gains `pickable`, from the prototype); a bar under the list says Nothing selected / N selected with the primary Turn on N, which opens the existing Turn on wizard with `?repo=` once for each ticked repository.
- pool-repositories-issues (F): no change, owner decision needed. The console Issues rows already follow the new rule UX-126 (LOOK483: a row crsp cannot fix opens the exact page, "Open luis-mc/comics-organizer"). The prototype words (Finish setup, Open the job log, Review the change) belong to prototype demo findings that carry a fix. Porting them would break UX-126.

## Tests
- Added: RepositoriesPage.test.tsx (tick and Turn on N), AwsPage.test.tsx (4 tests).
- Deleted: settings/Overflow.test.tsx (tested the removed form).
- e2e changed: setup-cloud.spec.ts rewritten for the AWS page, settings-save-bar.spec.ts (bar region named AWS).
- Ran locally: all of apps/controller-console (2002 pass, 0 fail), packages/ui (1505 pass), eslint and tsc clean, docs_check 0 errors.

## Docs
Change notes: web-console, dependency-setup, github-integration (docs_fold note). web-console spec and R5.115 test path updated; design-system next-version CHANGES (C-LOOK370-1) and content.md words.

## Gaps and prototype-side steps
- AWS: the prototype's Account, Role ARN, Region, instance types per size, Most machines at once, Disconnect AWS and Add a Persistent AWS machine are not built: the controller has no such data. Prototype-side: none, console gap only.
- The wait before a job goes away (overflow_after_minutes) has no control any more (crsp decides the timing, D773); the per-repository and total minute caps of the old form are gone from the UI (settings still hold them).
- Prototype-side steps from the report: home: take "need you", "no run yet", "nothing waits", "Disk"; github: take the console panes; issues: take "Open {name}" per UX-126.
- Parity screens at 1300 and 393 px were not taken: the dev server of this branch cannot sign in (GitHub sign-in on the owner's Chrome only works on 127.0.0.1:8460, the installed 0.1.112). Behaviour is covered by the tests above; screenshots need the build installed.
- The commit and PR carry no attribution line because .delivery/config.json sets no_attribution.
