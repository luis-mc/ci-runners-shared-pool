# CRSP752 contract: Analytics endpoints (draft 1, for CRSP746)

All routes are under `/api/v1`, need a signed-in user (viewer or more); the three POSTs need an admin (same as insight dismiss). A nil service answers 501. `days` is the shared range: 1, 7, 14, 30, 90 (same check as savings; other value is 400). Money is US dollars, `null`/absent when no price is known. Seconds are whole seconds. Absent means unknown, never 0.

## 1. GET /analytics/suggestions?days=14 (listAnalyticsSuggestions)
Built from real job history (the insight findings and the pool's own wait/idle numbers). Hidden ones are listed too, with their state, so the page can show a Hidden filter.

```
AnalyticsSuggestionList {
  items: AnalyticsSuggestion[],      // newest saving first
  open_count: int, open_minutes_week: int,
  enough_data: bool,                 // false under 50 finished jobs in the range
  generated_at: date-time }
AnalyticsSuggestion {
  id: string,                        // stable: "<kind>:<subject key>"
  kind: second_machine | cache | move_job | cpu_limit | flaky_test | slots | other,
  title: string, why: string,        // plain words
  target: { repository?: string, job?: string, machine_id?: string, labels?: string[] },
  saving: { minutes_week: int, money_week?: number },
  basis:  { text: string, jobs: int, from: date-time, to: date-time },   // what was measured
  confidence: high | medium | low,
  apply?: { label: string, setting: string, now: string, after: string },  // absent: nothing to apply, link only
  state: { state: open | applied | hidden, hidden_until?: date-time, applied_at?: date-time },
  first_seen: date-time, last_seen: date-time }
```

## 2. POST /analytics/suggestions/{suggestionId}/apply | /hide | /show
No body. Response `AnalyticsSuggestion` (new state). 404 unknown id; 409 apply on a hidden one or hide on an applied one; show on a suggestion that is not hidden is 409. `hide` sets `hidden_until` = now + 7 days; after that the suggestion is open again if still true. `show` clears the hide. `apply` records applied (and, where the suggestion has a setting, runs the same action plan as the insight Apply). Each is audited.

## 3. GET /analytics/run-elsewhere?days=14 (listAnalyticsRunElsewhere)
```
AnalyticsRunElsewhereList { items: RunElsewhereItem[], days, covered_days, generated_at }
RunElsewhereItem {
  repository: string, job: string,
  ran_on: { kind: pool | hosted | other, label: string, runs: int, p50_seconds?: int, cost_week?: number },
  verdict: known | unknown,
  unknown_reason?: no_history_on_pool | too_few_runs | no_matching_machine,   // when verdict is unknown
  candidates: [{ machine_id, machine, os, arch,
                 free_slot_share?: number 0..1,      // share of the range with a free slot
                 expected_wait_seconds?: int, expected_run_seconds?: int,
                 change_seconds?: int,               // negative = faster
                 change_money_week?: number }] }     // negative = cheaper
```
A candidate has numbers only when the pool ran this job (or the same job on that machine) at least 5 times in the range; else the numbers are absent and the item is `unknown`.

## 4. GET /analytics/failure-causes?days=14 (getAnalyticsFailureCauses)
```
AnalyticsFailureCauses {
  days, total_failed: int,
  causes: [{ cause: code | flaky | runner | cancelled, jobs: int, share: number 0..1,
             detail?: [{ reason: runner_lost | machine_offline | setup_step, jobs: int }] }],  // detail only on runner
  by_repository: [{ repository, code, flaky, runner, cancelled }],
  generated_at }
```
Rules: cancelled = result cancelled. flaky = failed attempt whose same head commit and job passed on a later attempt. runner = failed with runner lost, machine offline, or a failed pool setup step (before the first workflow step). code = every other failure. A job is counted once, first rule that fits in the order cancelled, runner, flaky, code.

Shapes may change until CRSP752 is READY; the final text is in `packages/contract/openapi.yaml` on branch CRSP752-analytics-apis.
