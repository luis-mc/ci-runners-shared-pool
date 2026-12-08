# CRSP752 contract: Analytics endpoints (final shapes; the source is packages/contract/openapi.yaml and ts/generated/schema.d.ts on this branch)

All under `/api/v1/analytics`. Read routes: any signed-in user. POST apply/hide/show: admin, audited. `days` = 1, 7, 14, 30, 90 (14 when absent, else 400). 501 when the service is not built. Absent means unknown, never 0.

Types in `components["schemas"]`: AnalyticsSuggestionList, AnalyticsSuggestion, AnalyticsSuggestionState, AnalyticsRunElsewhereList, AnalyticsRunElsewhereItem, AnalyticsRanOn, AnalyticsCandidate, AnalyticsFailureCauses, AnalyticsCauseRow, AnalyticsRepoCauses.

## GET /suggestions?days (listAnalyticsSuggestions)
`{items, open_count, open_minutes_week, enough_data, generated_at}`. Item: `id` ("finding-<n>"), `kind` second_machine|cache|move_job|flaky_test|slots|other, `title`, `why`, `target{repository?, subject?}`, `saving{minutes_week}`, `basis{text, jobs, from, to}`, `confidence` high|medium|low, `apply?{action machine_slots|repo_parallel_limit|light_lane, finding_id}` (start it with createInsightPlan), `finding_id?`, `state{state open|applied|hidden, hidden_until?, applied_at?}`, `first_seen`, `last_seen`. Largest saving first; hidden and applied ones are listed with their state. Only real findings: no cpu-limit kind (the engine has none).

## POST /suggestions/{suggestionId}/apply | hide | show (applyAnalyticsSuggestion, hideAnalyticsSuggestion, showAnalyticsSuggestion)
No body; returns AnalyticsSuggestion in its new state. apply = applied (final; the change goes through the finding's plan). hide = hidden until now + 7 days, open again after. show clears the hide. 404 unknown id; 409 apply on hidden, hide on applied, show when not hidden.

## GET /run-elsewhere?days (listAnalyticsRunElsewhere)
`{items, days, generated_at}`. Item: `repository`, `job`, `ran_on{kind hosted|other, label, runs, run_p50_seconds?, wait_p50_seconds?, cost_week?}`, `known`, `unknown_reason?` no_history_on_pool|too_few_runs|no_matching_machine, `candidates[{machine_id, machine, os, arch, online, runs, expected_wait_seconds?, expected_run_seconds?, change_seconds?, change_money_week?}]`. Numbers only with 5 successful pool runs of the job on that machine in the range; `change_*` negative = faster/cheaper. No estimate from other jobs.

## GET /failure-causes?days (getAnalyticsFailureCauses)
`{days, total_failed, causes[{cause code|flaky|runner|cancelled, jobs, share, detail?[{reason runner_lost|machine_offline|setup_step, jobs}]}], by_repository[{repository, code, flaky, runner, cancelled}], generated_at}`. Four causes always listed, in that order; detail only on runner.
