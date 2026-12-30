# CRSP864: study for LOOK479, AWS machines Help topic

Research only. No product code changed. Line numbers are of the checkout on 30 Dec 2026.

## Findings

### 1. The Help topic

`apps/controller-console/src/screens/help/topics.tsx:391-430`, id `aws-two-ways`, title *AWS machines: pay per job, or persistent*. No other Help topic is about AWS (grep of `docs/features` and `topics.tsx`).

| # | Sentence (line) | True today? | Evidence |
|---|---|---|---|
| 1 | "Two ways to use AWS. Both run in your own AWS account." (395) | **No.** One way is built, in part. | The pay-per-job way has settings and a console tab but no EC2 code. The persistent way has nothing. |
| 2 | "crsp starts one machine for one waiting job and ends it when the job ends." (400) | **No.** | No code starts or ends an EC2 instance. `docs/features/aws-overflow/spec.md:23` says "PROPOSED ... NOT YET IMPLEMENTED. No code is written." |
| 3 | Cost: only the minutes a job ran; nothing billed while no job waits (402-405) | **No** (no machine ever starts). The rule is the planned design. | `spec.md` R5.40 and following; `settings/settings.go:498` (aws_ec2 without a rate has no budget enforced). |
| 4 | Caches: none kept, clean machine each job (407) | **No** (same reason). | Spec design only. |
| 5 | Best for: a few jobs now and then (408-411) | Advice, not a claim of behaviour. Fine once the machine exists. | |
| 6 | Button *Open Where jobs run* (413) | **Yes.** | `WHERE_PATH`, the Where jobs run tab lists AWS as a place. |
| 7 | "Persistent AWS machine: always on" and "crsp starts an instance that joins the pool like any machine and stays until you stop it." (414-417) | **No.** | No route, field or code. `docs/features/machines/spec.md:49`: "Cloud machines (later; decision 0005)." |
| 8 | Cost: by the hour while it exists (419) | **No.** | Same. |
| 9 | Caches stay warm (420) | **No.** | Same. |
| 10 | Best for: steady work on a bigger machine (421-424) | Advice. Fine once built. | |
| 11 | Button *Add a machine* (426) | **Partly.** The wizard opens, but its AWS row is disabled. | `AddMachine.tsx:1231-1246` builds the row, `:1444` gives the reason `This controller cannot start AWS machines.` (`scanWords.ts:38`). |
| 12 | "An AWS account connected for a persistent AWS machine also opens the AWS tab in Pool configuration, even while AWS is off in Where jobs run." (429-431) | **No.** | No account can be connected. The AWS tab (`AwsPage.tsx`) opens whatever the switch says; it shows a Note while AWS is off in Where jobs run. It does not depend on a connected account. `docs/features/web-console/spec.md:248`: account, role, region, instance types and Disconnect "are not built: the API has no data for them". |

So 9 of 12 sentences describe behaviour that does not exist. Only the two buttons and the advice lines are right or harmless.

### 2. What an AWS machine is in crsp today

- **Console, Add a machine:** one disabled row, name *AWS machine*, address *Your AWS account*, system *Linux or Windows* (`screens/machines/scanWords.ts:34-38`, `AddMachine.tsx:1231-1246`, `:1430-1444`). Its contract join value is `cloud_machine` (`api.gen.go:1479`, comment at `:10174`: "the prototype's cloud"). The comment on line 1231 says "the contract has no AWS routes yet".
- **Console, AWS tab:** `/pool/configuration/aws`, `screens/crsp/setup/configuration/AwsPage.tsx` with words in `whereWords.ts` (`AWS_WORDS`, lead at line 96 says one machine for one job, then ended). Panes: AWS (status, label, spent this month), Limits (label, price of a minute, monthly money, minutes per repository and for all, systems), *AWS machines now*. It edits the `overflow_targets` setting only. Switch is blocked with `awsUnavailable` = "This controller cannot start AWS machines." (`whereWords.ts:70`).
- **Controller backend:** `apps/controller/internal/settings/settings.go:453` (`TargetAWSEC2 = "aws_ec2"`), `:478-525` (validation: kind, label needed when enabled), `repos/fallback.go:52,620` (target names, "AWS EC2 has no rate"), generated enums `OverflowTargetKindAwsEc2`, `RepositoryRoutingTargetAwsEc2`, `ElsewhereJobWhy Cloud` in `api/gen/api.gen.go`. **No EC2 code anywhere.** `internal/backend/` has `container`, `linux`, `macos`, `macvm`, `persistent`, `windows`, `vmclone` and no `aws` or `ec2`. `go.mod` has `aws-sdk-go-v2` only as an indirect dependency; no controller package imports `ec2`.
- **Specs:** `docs/features/aws-overflow/spec.md` (372 lines): per-job overflow only, PROPOSED, never built. Persistent AWS machine is not in it (it mentions "Windows instances are a later version"). `docs/features/machines/spec.md:49`: cloud machines are a non-goal ("later; decision 0005"). `docs/features/web-console/spec.md:239,248` records the LOOK473 tab rename and the not-built list. Change note: `docs/features/web-console/changes/LOOK473.md`.
- **Short answer:** today an AWS machine is a settings row plus a disabled wizard row. crsp starts nothing in AWS.

### 3. What a persistent AWS machine needs

The per-job overflow (spec R5.x) is the base: a persistent machine reuses its connection, so build that first. Without it there is no AWS credential.

- **Contract (OpenAPI, then regenerate Go and TS):**
  - AWS connection: `GET/PUT /aws/connection` (region, role or certificate state, last check, caps), `POST /aws/connect` (template file), `POST /aws/check`, `DELETE /aws/connection`.
  - Machine: `POST /machines/cloud` (instance type, system, name, disk), a `cloud` block on the machine (`instance_id`, `region`, `instance_type`, `state`, `hourly_usd`, `started_at`), `POST /machines/{id}/stop|start|terminate`.
  - Fields: `Machine.kind = cloud`, `FoundJoin cloud_machine` enabled, an `aws_connected` flag so the AWS tab and Add a machine can tell.
- **Backend (Go):** an `internal/aws` package (credential, EC2 client, tags `crsp-controller`, sweep of unknown instances, dry-run checks); a cloud variant in `machines/service.go` that launches an instance with a join file in user data so it joins like any machine (existing `joinfile`, `packages`); a state record in `store`; hourly cost counted for the money limit and notifications; Doctor rows for a lost or stopped instance; stop, start and terminate. Not in this list: Windows or macOS instances (later).
- **Console:** enable the AWS row in Add a machine (`AddMachine.tsx`), with steps for type, size and system; connect wizard and the real AWS tab (account, region, Disconnect); a machine page showing the instance, its hourly cost and Stop, Start, Terminate; a machine-table kind word.
- **Docs:** a new feature spec section (or a spec for `aws-machines`), `content.md` words in `next-version`, a decision record superseding 0005's "later", a change note.
- **Owner decisions needed before step 3:** credential model (certificate and Roles Anywhere as the overflow spec says, or access key); whether a stopped instance keeps billing for its disk; cost guard (an instance is billed with or without jobs); caches live on the instance disk.

### 4. Sentences that are wrong today, with plain wording that can ship now

Reword now so the topic says what exists. Words only. Rules: CORE-1 and CORE-5 (short, plain; promise nothing that is not built), content rules of design-system `v<N>` `content`. New words must go to `next-version/content.md` first (AGENTS.md checklist); that is a words change only, no behaviour.

| # | Now | Proposed |
|---|---|---|
| title | AWS machines: pay per job, or persistent | AWS machines |
| intro | Two ways to use AWS. Both run in your own AWS account. | AWS is a place where jobs can run when your machines are full. crsp cannot start AWS machines yet. |
| 2 | crsp starts one machine for one waiting job and ends it when the job ends. | When this works, crsp starts one AWS machine for one waiting job and ends it when the job ends. |
| 3-4 | Cost / Caches lines of pay per job | Keep as plan, under the heading *How it will work*. Same words, in the future tense: "You pay only for the minutes a job runs." "Nothing is kept between jobs." |
| 7 | Persistent AWS machine: always on. crsp starts an instance that joins the pool like any machine and stays until you stop it. | **Persistent AWS machine (not available yet).** An AWS machine that stays on and joins the pool like your other machines. |
| 8-9 | Cost by the hour...; Caches stay warm... | Delete both lines until it exists, or prefix *Later:*. |
| 11 | button *Add a machine* | Keep. The wizard shows the AWS row off with its reason. |
| 12 | An AWS account connected for a persistent AWS machine also opens the AWS tab... | **Delete.** It is false and the tab is already described by its own page. |

Keyword string (`topics.tsx:396-397`) can keep `persistent aws machine` so search finds it.

This reword is the smallest honest fix, and it must be reverted to the original wording when step 8 ships (LOOK479 keeps that revert in its scope).

## Plan

Estimates are focused agent hours, tests included. The order is forced: words first, then the AWS connection, then the machine. Steps 2 to 4 are also the per-job overflow work, so they pay for both Help sentences 2-4 and 7-10.

| # | Task | Files | Tests | Spec | Hours |
|---|---|---|---|---|---|
| 1 | Reword the Help topic to match today (Section 4). Owner words approval first. | `apps/controller-console/src/screens/help/topics.tsx`; `docs/design-system/next-version/content.md` + `CHANGES.md` | `screens/help` topic tests (update text expectations, no weakening); `crsp518-parts.test.tsx` if it quotes the topic | `docs/features/web-console` change note, minor | 1.5 |
| 2 | Decision record: persistent AWS machine, credential model, cost and caches, supersedes the "later" of 0005 | `docs/architecture/decisions/` new record | `docs_check.py` | `docs/features/aws-overflow/spec.md` (add persistent machine section), `docs/features/machines/spec.md:49` | 2 |
| 3 | Contract: AWS connection routes, `Machine.kind=cloud`, cloud block, stop/start/terminate; regenerate Go and TS | OpenAPI source, `internal/api/gen/api.gen.go`, `internal/api/client/client.gen.go`, console client | contract and gen-drift checks | aws-overflow + machines specs | 4 |
| 4 | AWS connection backend: `internal/aws` (credential, STS, EC2 client, dry-run checks, tags, sweep), store table, notifications on failure | `apps/controller/internal/aws/*`, `store/*`, `settings/settings.go`, `go.mod` (direct dep) | Go unit tests with a fake EC2 client; no real AWS in CI | aws-overflow R5.x | 14 |
| 5 | Connect wizard and real AWS tab (account, region, Check again, Disconnect); AWS switch enabled only when connected | `AwsPage.tsx`, `whereWords.ts`, new wizard under `screens/crsp/setup/configuration/`, shared wizard parts | `AwsPage.test.tsx`, wizard states (first run, running, paused, stopped, failed, done, done after reload), DOM layout at 360, 393, 1300 px | web-console spec section at line 248, design-system content | 10 |
| 6 | Cloud machine backend: launch, join via join file, state, stop/start/terminate, hourly cost into the money limit, Doctor rows | `machines/service.go`, `machines/repo.go`, `internal/aws`, `store/machinehealth.go`, `doctor/*`, `internal/joinfile` | Go tests with fake EC2: launch, join, stop, lost instance, sweep; a lifecycle test | machines spec (new R5.x rows) | 12 |
| 7 | Console: enable the AWS row in Add a machine (type, size, system steps), machine page for a cloud machine with Stop, Start, Terminate and cost | `screens/machines/AddMachine.tsx`, `scanWords.ts`, `Machines.tsx`, machine page, `AddMachine.test.tsx`, `bulletinScreens.test.tsx` | component tests, wizard behaviour, no-app-CSS scan, layout at 360, 393, 1300 px | machines spec R5.3b, web-console spec | 8 |
| 8 | Restore the Help topic to describe both ways; remove *not available yet*; delete test expectations of the old words | `topics.tsx`, `content.md` | Help tests | web-console change note | 1 |
| 9 | End-to-end smoke on a real AWS test account (owner supplies account); release fold, docs check | `docs/work` report only | manual smoke, `docs_check.py` | all above | 3 |

Total about 55.5 h. Step 1 alone (1.5 h) closes the false-claim problem now. Steps 4 and 6 are the risk: they need an AWS account the owner provides and decisions listed in Findings section 3.

No product code, settings, `.gitleaksignore` or generated file was changed by this study.
