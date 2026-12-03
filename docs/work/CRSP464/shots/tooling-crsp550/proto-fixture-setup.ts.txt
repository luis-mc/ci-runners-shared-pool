// CRSP511 wave 3: the setup area's own answers on top of protoApi (owned by the setup route port, so the agents edit
// disjoint files). What the prototype's setup screens show (repoSetup, suggestions, ux) that the shared fixture does
// not answer yet: the repositories, the runners, the suggestions, the preferences.
import { readFileSync } from 'node:fs';
import type { Mock } from '../e2e/tests/web-console/fixtures';
import { repository, runner } from '../e2e/tests/web-console/fixtures';

const proto = JSON.parse(readFileSync(new URL('./proto-data.json', import.meta.url), 'utf8'));
const NOW = Date.parse('2026-11-29T14:32:00Z');
const iso = (ms: number) => new Date(ms).toISOString();

/** The prototype's seven listed repositories (and one public one the pool does not list), by id of repoSetup. */
const ids: Record<string, number> = {
  'r-infra': 11,
  'r-data': 12,
  'r-web': 13,
  'r-api': 14,
  'r-ios': 15,
  'r-docs': 16,
  'r-site': 17,
};
const rows: { id: string; name: string }[] = proto.repoSetup.groups.flatMap(
  (g: { rows: { id: string; name: string }[] }) => g.rows,
);
const group = (id: string) =>
  proto.repoSetup.groups.find((g: { id: string }) => g.id === id).rows.map((r: { id: string }) => r.id);

const fresh = { mode: 'webhook', failures_in_a_row: 0, last_result: 'ok', last_delivery_at: iso(NOW - 60_000) };
const apiRepositories = rows.map((r) => {
  const name = r.name.split('/')[1]!;
  const using = group('using').includes(r.id) || group('needs-you').includes(r.id);
  return repository({
    id: ids[r.id]!,
    full_name: r.name,
    owner: 'octo',
    name,
    pool_on: using,
    needs_status: using ? 'ready' : undefined,
    variables:
      r.id === 'r-infra'
        ? [{ name: 'CI_RUNS_ON', status: 'missing' }]
        : r.id === 'r-data'
          ? [{ name: 'CI_RUNS_ON', status: 'wrong' }]
          : using
            ? [{ name: 'CI_RUNS_ON', status: 'ok' }]
            : [],
    // "1 repository missed a delivery": octo/api
    webhook: using
      ? r.id === 'r-api'
        ? { ...fresh, last_result: 'missed' }
        : fresh
      : undefined,
    ...(r.id === 'r-site' ? { pool_off_reason: 'left_installation', user_is_github_admin: false } : {}),
  });
});
apiRepositories.push(
  repository({ id: 18, full_name: 'octo/open', owner: 'octo', name: 'open', visibility: 'public' }),
);

/** 15 ready runners: 6 idle, 9 busy (the prototype's Runners tile). */
const apiRunners = Array.from({ length: 15 }, (_, i) =>
  runner({
    id: `r${i + 1}`,
    name: `crsp-${i + 1}`,
    machine_id: proto.machines[i % 4].id,
    machine_name: proto.machines[i % 4].name,
    state: i < 6 ? 'idle' : 'busy',
    scope: { kind: 'repository', repository_id: 13 },
    labels: ['self-hosted'],
  }),
);

/** The prototype's five suggestions as findings. "sure" is a finding crsp can act on (action_kind); "a guess" cannot
 * be told apart from "likely" by the API (it has no confidence field), so s-5 reads "likely" in the app. */
const ACTION: Record<string, string> = {
  's-1': 'machine_slots',
  's-2': 'light_lane',
  's-4': 'machine_slots',
};
const apiFindings = proto.suggestions.rows.map((r: any, i: number) => ({
  id: 100 + i,
  kind: 'wait.hold',
  scope: 'repo',
  repository_id: 1,
  repository: r.repository,
  area: 'waits',
  title: r.title,
  fix: r.fix.replace(/^Fix:\s*/, ''),
  evidence: {},
  minutes_saved_week: r.minutes,
  ...(r.sure === 'sure' ? { action_kind: ACTION[r.id] ?? 'machine_slots' } : {}),
  first_seen: iso(NOW - (10 - i) * 86_400_000),
  last_seen: iso(NOW - 3_600_000),
}));
// "your yes" is the decides word of an action_kind finding; s-4 is "your yes" in the prototype as well.
apiFindings[3].action_kind = 'machine_slots';

export function setupApi(mock: Mock): Mock {
  return mock
    .on('GET', '/api/v1/insights/findings', { items: apiFindings, total: apiFindings.length })
    .on('GET', '/api/v1/insights/summary', { enough_data: true })
    .on('GET', '/api/v1/github/repositories', { items: apiRepositories, stale: { stale: false } })
    .on('GET', '/api/v1/runners', { items: apiRunners });
}
