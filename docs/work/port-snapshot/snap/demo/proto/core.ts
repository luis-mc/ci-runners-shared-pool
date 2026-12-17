// LOOK270 (WP1): runs, jobs, machines, runners, overview, timeline, logs and repositories answered from the prototype's
// records at the sim second. Handlers added here override the e2e fixtures (see `Mock.protoMode`).
import { MACHINES, REPOS } from '../../../data';
import { buildJobLog } from '../../../joblog12data';
import { machineStateAt } from '../../../data';
import type { Mock } from '../fixtures';
import { protoClock, isoOf } from './clock';
import {
  allRunners,
  apiJob,
  apiJobDetail,
  apiMachine,
  apiOverview,
  apiRunItem,
  apiRunSummary,
  apiRunner,
  exact,
  jobAt,
  jobRec,
  jobsNow,
  machineOf,
  repoId,
  repoOfId,
  runAt,
  runRec,
  runnerApiName,
  runnerByApiId,
  runsNow,
  type Schemas,
} from './build';
import { isRemoved, removalSummary } from './removal';
import { EXTRA_REPOS } from './build';
import { PERSONA_FULL } from './personaRepos';
import { apiRepository, repositoryActivity, testRunSummaries } from './repos';
import { firstRunWorld, runnerInWorld } from './world';

type Q = URLSearchParams;
const T = () => protoClock.t;
const stale = { stale: false } as const;

/** LOOK363: a runner whose removal is on its way is 'removing' and carries the summary the list and its page show. */
const withRemoval = (r: Schemas['Runner']): Schemas['Runner'] => {
  const removal = removalSummary(r.id);
  return removal ? ({ ...r, state: 'removing', removal } as Schemas['Runner']) : r;
};

/** A page of an array by the `cursor` (an offset) and `limit` of the query. */
function pageOf<X>(
  items: X[],
  q: Q,
  max = 100,
): { items: X[]; next_cursor?: string; total: number } {
  const from = Number(q.get('cursor') ?? 0) || 0;
  const limit = Math.min(Number(q.get('limit') ?? max) || max, max);
  const slice = items.slice(from, from + limit);
  return {
    items: slice,
    ...(from + limit < items.length ? { next_cursor: String(from + limit) } : {}),
    total: items.length,
  };
}

const inWindow = (q: Q, at: string | undefined): boolean => {
  if (!at) return true;
  const from = q.get('from');
  const to = q.get('to');
  return (!from || at >= from) && (!to || at <= to);
};

function jobFilter(q: Q) {
  const repo = q.get('repository_id')
    ? repoOfId(Number(q.get('repository_id')))
    : undefined;
  const text = (q.get('q') ?? '').toLowerCase();
  const runner = q.get('runner');
  return (j: Schemas['Job']): boolean =>
    (!q.get('state') || j.state === q.get('state')) &&
    (!repo || j.repository === repo) &&
    (!q.get('machine_id') || j.machine_id === q.get('machine_id')) &&
    (!q.get('backend') || j.backend === q.get('backend')) &&
    (!q.get('result') || j.result === q.get('result')) &&
    (!runner ||
      j.runner_id === runner ||
      j.runner_name === runner ||
      j.runner?.name === runner) &&
    (!q.get('runner_kind') || j.runner_origin === q.get('runner_kind')) &&
    (!q.get('job_ident') || j.job_ident === q.get('job_ident')) &&
    (!q.get('branch') || j.branch === q.get('branch')) &&
    (!q.get('run_id') || j.run_id === Number(q.get('run_id'))) &&
    (!q.get('label') || j.labels.includes(q.get('label') ?? '')) &&
    (!text ||
      `${j.job_name} ${j.repository} ${j.run_title ?? ''} ${j.branch ?? ''}`
        .toLowerCase()
        .includes(text)) &&
    inWindow(q, j.completed_at ?? j.created_at);
}

function listJobs(q: Q): Schemas['Job'][] {
  const all = jobsNow(T()).map(apiJob).filter(jobFilter(q));
  const at = (j: Schemas['Job']) =>
    j.completed_at ?? j.started_at ?? j.queued_at ?? j.created_at ?? '';
  const queued = all
    .filter((j) => j.state === 'queued')
    .sort((a, b) => at(a).localeCompare(at(b)));
  const running = all
    .filter((j) => j.state === 'running')
    .sort((a, b) => at(b).localeCompare(at(a)));
  const done = all
    .filter((j) => j.state === 'done')
    .sort((a, b) => at(b).localeCompare(at(a)));
  return [...queued, ...running, ...done];
}

function listRuns(q: Q): Schemas['RunSummary'][] {
  const repo = q.get('repository_id')
    ? repoOfId(Number(q.get('repository_id')))
    : undefined;
  const text = (q.get('q') ?? '').toLowerCase();
  // LOOK424 (R3-5): the runs of the first job (test jobs, runs of merged pull requests) count as runs, in the First run world too.
  const rows = [...(firstRunWorld() ? [] : runsNow(T()).map(apiRunSummary)), ...testRunSummaries()]
    .filter(
      (r) =>
        (!q.get('state') || r.state === q.get('state')) &&
        (!q.get('result') || r.result === q.get('result')) &&
        (!repo || r.repository === repo) &&
        (!q.get('branch') || r.branch === q.get('branch')) &&
        (!q.get('workflow') ||
          r.workflow_name === q.get('workflow') ||
          r.workflow === q.get('workflow')) &&
        (!q.get('actor') || r.actor === q.get('actor')) &&
        (!text ||
          `${r.title ?? ''} ${r.repository} ${r.branch}`.toLowerCase().includes(text)) &&
        inWindow(q, r.completed_at ?? r.created_at),
    );
  const at = (r: Schemas['RunSummary']) => r.completed_at ?? r.created_at;
  return rows.sort((a, b) => at(b).localeCompare(at(a)));
}

function timeline(q: Q): Schemas['Timeline'] {
  const t = T();
  const hours = Number(q.get('hours') ?? 6) || 6;
  const only = q.get('machine_id');
  const machines = MACHINES.filter((m) => !only || m.id === only);
  const rows: Schemas['TimelineRow'][] = machines.flatMap((m) => [
    ...Array.from({ length: m.slots }, (_, i) => ({
      key: `${m.id}:${i + 1}`,
      machine_id: m.id,
      machine_name: m.name,
      slot: i + 1,
      label: `${m.name} slot ${i + 1}`,
    })),
    {
      key: `${m.id}:waiting`,
      machine_id: m.id,
      machine_name: m.name,
      label: `${m.name} waiting`,
    },
  ]);
  const bars: Schemas['TimelineBar'][] = [];
  for (const v of jobsNow(t)) {
    const d = v.def;
    if (!machines.some((m) => m.id === d.machine)) continue;
    if (v.state === 'skipped') continue;
    if (v.state === 'waiting') {
      bars.push(
        exact<Schemas['TimelineBar']>({
          id: `b${d.id}`,
          job_id: d.id,
          row_id: `${d.machine}:waiting`,
          state:
            d.waitReason === 'no_runner_with_labels'
              ? 'no_runner_fits'
              : 'waiting_runner',
          label: d.name,
          repository: v.run.repo,
          start: isoOf(d.queuedAt),
          wait_from: isoOf(d.queuedAt),
          detail: v.waitText,
        }),
      );
      continue;
    }
    if (v.state === 'upcoming') continue;
    const ended = v.endedAt !== undefined;
    bars.push(
      exact<Schemas['TimelineBar']>({
        id: `b${d.id}`,
        job_id: d.id,
        row_id: `${d.machine}:${Math.min(d.slot || 1, machineOf(d.machine)?.slots ?? 1)}`,
        state:
          v.state === 'running'
            ? 'running'
            : v.state === 'failed' || v.state === 'timed out'
              ? 'failed'
              : 'done',
        label: d.name,
        repository: v.run.repo,
        start: isoOf(d.startAt),
        end: ended ? isoOf(v.endedAt ?? d.startAt) : undefined,
        detail: v.state,
      }),
    );
  }
  const from = isoOf(t - hours * 3600);
  return {
    now: isoOf(t),
    from,
    to: isoOf(t + 5400),
    rows,
    bars: bars.filter((b) => (b.end ?? b.start) >= from),
    more_before: true,
  };
}

function jobLog(id: number, q: Q): Schemas['JobLog'] {
  const def = jobRec(id);
  if (!def) return { available: false, reason: 'not_found', steps: [], lines: [] };
  const v = jobAt(def, T());
  if (v.state === 'skipped' || v.state === 'upcoming' || v.state === 'waiting')
    return { available: false, reason: 'not_found', steps: [], lines: [] };
  const log = buildJobLog(v);
  const steps = log.steps.map((s) =>
    exact<Schemas['JobLogStep']>({
      number: s.n,
      name: s.name,
      state: s.state === 'pending' ? 'queued' : s.state,
      lines: s.lineCount,
      seconds: s.secs,
    }),
  );
  const want =
    Number(q.get('step') ?? 0) ||
    (
      log.steps.find((s) => s.state === 'failed') ??
      log.steps.find((s) => s.state === 'running') ??
      log.steps[0]
    )?.n;
  const step = log.steps.find((s) => s.n === want);
  const lines: Schemas['JobLogLine'][] = [];
  for (const it of step?.items ?? []) {
    const all = it.type === 'line' ? [it.line] : [it.group.head, ...it.group.lines];
    for (const l of all)
      lines.push({
        n: l.no,
        text: l.text,
        kind: l.kind === 'notice' ? 'plain' : l.kind,
        at: l.ts,
      });
  }
  const from = Number(q.get('from') ?? 0) || 0;
  return {
    available: true,
    steps,
    ...(step ? { step: step.n } : {}),
    lines: lines.filter((l) => l.n > from),
  };
}

/** LOOK369: the join codes the Add a machine wizard makes here. Codes and fingerprints are built at run time. */
const joinCodes = new Map<string, Schemas['JoinCode']>();
const madeAt = new Map<string, number>();
let latestJoin = '';
let thisPcAddedAt = 0;
const hex = (n: number): string =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');

function installCommands(code: string): Schemas['InstallCommands'] {
  // Owner 14 Dec (CRSP818): a new machine has no crsp yet, so each pasted command
  // first downloads the agent installer from the controller, checks its SHA-256,
  // installs crsp when it is missing, then joins. Same shape as the controller's
  // own wrap (machines manualInstall).
  const base = 'pool.lan:8461';
  const pin = '0'.repeat(64);
  const sha = 'a3f1'.repeat(16);
  const join = `agent install --controller ${base} --fingerprint ${pin} --join-code ${code}`;
  const unix = (asset: string, check: string) =>
    [
      'command -v crsp >/dev/null || {',
      `  curl -fsSL -o /tmp/crsp-agent.tar.gz 'https://${base}/downloads/${asset}' &&`,
      `  echo '${sha}  /tmp/crsp-agent.tar.gz' | ${check} -c - &&`,
      '  tar xzf /tmp/crsp-agent.tar.gz -C /tmp && sudo sh /tmp/crsp-agent/install.sh',
      '} &&',
      `sudo crsp ${join}`,
    ].join('\n');
  const windows = [
    "$crsp = Join-Path $env:ProgramFiles 'crsp\\crsp.exe'",
    'if (-not (Test-Path $crsp)) {',
    "  $zip = Join-Path $env:TEMP 'crsp-agent.zip'",
    `  Invoke-WebRequest -UseBasicParsing -Uri 'https://${base}/downloads/CrspAgent-win-x64.zip' -OutFile $zip`,
    `  if ((Get-FileHash -Algorithm SHA256 $zip).Hash.ToLower() -ne '${sha}') { throw 'the download does not match its SHA-256; nothing was installed' }`,
    '  Expand-Archive -Force $zip "$env:TEMP\\crsp-agent-setup"',
    '  & "$env:TEMP\\crsp-agent-setup\\crsp-agent\\install.ps1"',
    '}',
    `& $crsp ${join}`,
  ].join('\n');
  return {
    controller_address: 'pool.lan',
    agent_port: 8461,
    cert_sha256: pin,
    items: [
      { os: 'linux', command: unix('CrspAgent-linux-x64.tar.gz', 'sha256sum') },
      { os: 'macos', command: unix('CrspAgent-macos-arm64.tar.gz', 'shasum -a 256') },
      { os: 'windows', command: windows },
    ],
  };
}

/** The machine each join code makes (an added machine, LOOK391); a code without one makes the demo's Linux server. */
const joinedTo = new Map<string, string>();
export function newJoin(ttlMinutes = 15, machineId?: string): Schemas['JoinCode'] {
  const t = protoClock.t;
  const join: Schemas['JoinCode'] = {
    id: `jc-${hex(8)}`,
    state: 'waiting',
    progress: 'waiting',
    created_at: isoOf(t),
    expires_at: isoOf(t + ttlMinutes * 60),
  };
  joinCodes.set(join.id, join);
  madeAt.set(join.id, Date.now());
  latestJoin = join.id;
  if (machineId) joinedTo.set(join.id, machineId);
  return join;
}

/** The join code with this id; an empty id (a file answer carries its id in a header the demo cannot send) is the latest. */
export function joinCodeOf(id: string): Schemas['JoinCode'] | undefined {
  const join = joinCodes.get(id || latestJoin);
  if (!join || join.state !== 'waiting') return join;
  // The agent connects, makes its runners and joins a few seconds after the code is made.
  const age = Date.now() - (madeAt.get(join.id) ?? 0);
  if (age > 8000) return { ...join, state: 'joined', progress: 'ready', machine_id: joinedTo.get(join.id) ?? 'linuxsrv' };
  if (age > 6000) return { ...join, progress: 'runners_ready' };
  if (age > 3000) return { ...join, progress: 'connected' };
  return join;
}

export function installCore(mock: Mock): void {
  const t = T;
  mock
    .on('GET', '/api/v1/overview', () =>
      // LOOK420 (N4): nothing has run in the First run world.
      firstRunWorld()
        ? { ...apiOverview(t()), queued_count: 0, queued: [], running: [], minutes_saved_today: [] }
        : apiOverview(t()),
    )
    .on('GET', '/api/v1/machines', () => ({
      items: MACHINES.map((m) => apiMachine(m, t())),
    }))
    .on('GET', '/api/v1/machines/:id', (_c: unknown, p: Record<string, string>) => {
      const m = machineOf(p.id ?? '');
      return m
        ? apiMachine(m, t())
        : { status: 404, error: { code: 'not_found', message: 'No such machine' } };
    })
    .on('GET', '/api/v1/runners', (c: { query: Q }) => {
      const mid = c.query.get('machine_id');
      const st = c.query.get('state');
      const shown = new Set(
        MACHINES.flatMap((m) =>
          m.runners
            .filter((r) => runnerInWorld(m.id, r.slot))
            .map(runnerApiName),
        ),
      );
      return {
        items: allRunners(t())
          .filter((r) => shown.has(r.id))
          .filter((r) => !isRemoved(r.id))
          .map(withRemoval)
          .filter((r) => (!mid || r.machine_id === mid) && (!st || r.state === st)),
      };
    })
    .on('GET', '/api/v1/runners/:id', (_c: unknown, p: Record<string, string>) => {
      const r = runnerByApiId(decodeURIComponent(p.id ?? ''));
      return r && !isRemoved(runnerApiName(r))
        ? withRemoval(apiRunner(r, t()))
        : { status: 404, error: { code: 'not_found', message: 'No such runner' } };
    })
    .on('GET', '/api/v1/runs', (c: { query: Q }) => ({
      ...pageOf(listRuns(c.query), c.query),
      stale,
    }))
    // LOOK312: the checks of one commit (the 'all checks of <sha>' link): every demo run on that commit, one row per job.
    .on('GET', '/api/v1/commits/:sha/checks', (c: { query: Q }, p: Record<string, string>) => {
      const sha = (p.sha ?? '').toLowerCase();
      const repo = c.query.get('repository');
      const runs = runsNow(t())
        .map(apiRunItem)
        .filter(
          (r) =>
            (r.head_sha.startsWith(sha) || sha.startsWith(r.head_sha)) &&
            (!repo || r.repository === repo),
        );
      const first = runs[0];
      if (!first)
        return { status: 404, error: { code: 'not_found', message: 'No such commit' } };
      const stateOf = (j: Schemas['Job']): Schemas['CommitCheck']['state'] =>
        j.state === 'queued'
          ? 'queued'
          : j.state === 'running'
            ? 'running'
            : j.result === 'success'
              ? 'passed'
              : j.result === 'failure'
                ? 'failed'
                : j.result === 'skipped'
                  ? 'skipped'
                  : 'cancelled';
      const items = runs.flatMap((r) =>
        r.jobs.map((j) => {
          const s = j.started_at ? Date.parse(j.started_at) : undefined;
          const e = j.completed_at ? Date.parse(j.completed_at) : undefined;
          return {
            name: `${r.workflow_name} / ${j.job_name}`,
            state: stateOf(j),
            ...(s !== undefined && e !== undefined ? { seconds: Math.round((e - s) / 1000) } : {}),
            required: false,
            external: false,
            run_id: r.id,
            job_id: j.id,
          };
        }),
      );
      return {
        sha: first.head_sha,
        repository: first.repository,
        ...(first.title ? { message: first.title } : {}),
        branch: first.branch,
        ...(first.pull_request
          ? { pull_request: { number: first.pull_request, title: first.pull_request_title ?? first.title ?? `#${first.pull_request}` } }
          : {}),
        required_known: false,
        items,
      } satisfies Schemas['CommitChecks'];
    })
    .on('GET', '/api/v1/runs/:id', (c: { query: Q }, p: Record<string, string>) => {
      const rec = runRec(Number(p.id));
      if (!rec)
        return { status: 404, error: { code: 'not_found', message: 'No such run' } };
      return apiRunItem(runAt(rec, t()));
    })
    .on(
      'GET',
      '/api/v1/runs/:id/annotations',
      (_c: unknown, p: Record<string, string>) => {
        const rec = runRec(Number(p.id));
        const run = rec ? runAt(rec, t()) : undefined;
        const items = (run?.jobs ?? []).flatMap((j) =>
          j.failedStep
            ? [
                {
                  level: 'error' as const,
                  message: `${j.failedStep.name} failed.`,
                  title: j.def.name,
                  job_id: j.def.id,
                  job_name: j.def.name,
                },
              ]
            : [],
        );
        return { items, available: true } satisfies Schemas['RunAnnotationList'];
      },
    )
    .on('GET', '/api/v1/runs/:id/artifacts', (_c: unknown, p: Record<string, string>) => {
      const rec = runRec(Number(p.id));
      const items = (rec?.artifacts ?? []).map((a, i) => {
        const [n, unit] = a.size.split(' ');
        const mult = unit === 'GB' ? 1024 ** 3 : unit === 'MB' ? 1024 ** 2 : 1024;
        return {
          id: `${rec?.id}-${i}`,
          name: a.name,
          size_bytes: Math.round(Number(n) * mult),
          expired: false,
        };
      });
      return { items, available: true } satisfies Schemas['RunArtifactList'];
    })
    .on('GET', '/api/v1/jobs', (c: { query: Q }) => ({
      ...pageOf(firstRunWorld() ? [] : listJobs(c.query), c.query),
      stale,
    }))
    .on('GET', '/api/v1/jobs/:id', (_c: unknown, p: Record<string, string>) => {
      const def = jobRec(Number(p.id));
      if (!def)
        return { status: 404, error: { code: 'not_found', message: 'No such job' } };
      return apiJobDetail(jobAt(def, t()), t());
    })
    .on('GET', '/api/v1/jobs/:id/log', (c: { query: Q }, p: Record<string, string>) =>
      jobLog(Number(p.id), c.query),
    )
    .on('GET', '/api/v1/timeline', (c: { query: Q }) => timeline(c.query))
    .on('GET', '/api/v1/github/repositories', (c: { query: Q }) => {
      const pool = c.query.get('pool');
      const text = (c.query.get('q') ?? '').toLowerCase();
      // LOOK420 (N4, D806): the First run world lists the persona's five repositories and no other.
      const all = firstRunWorld() ? [...PERSONA_FULL] : [...REPOS, ...EXTRA_REPOS];
      const rows = all.map(apiRepository).filter(
        (r) =>
          (!pool || (pool === 'on') === r.pool_on) &&
          (!text || r.full_name.toLowerCase().includes(text)),
      );
      return { ...pageOf(rows, c.query, 100), stale };
    })
    .on('GET', '/api/v1/repositories/activity', () => repositoryActivity(t()))
    // LOOK369: Add a machine. Every way makes a join code that waits; Stop withdraws it.
    .on('GET', '/api/v1/install-command', () => installCommands('<join code>'))
    .on('POST', '/api/v1/join-codes', (c: { body?: { ttl_minutes?: number } }) => {
      const code = `DEMO-${hex(10)}`;
      return {
        code,
        join_code: newJoin(c.body?.ttl_minutes),
        commands: installCommands(code),
      } satisfies Schemas['JoinCodeCreated'];
    })
    .on('POST', '/api/v1/join-codes/ssh', () => newJoin())
    .on('POST', '/api/v1/join-files', (c: { body?: { ttl_minutes?: number } }) => {
      newJoin(c.body?.ttl_minutes);
      return '#!/bin/sh\n# demo installer\n';
    })
    .on('DELETE', '/api/v1/join-codes/:id', (_c: unknown, p: Record<string, string>) => {
      const join = joinCodeOf(p.id ?? '');
      if (join) joinCodes.set(join.id, { ...join, state: 'revoked' });
      return undefined;
    })
    // Add this PC: the built-in agent joins a few seconds after the press.
    .on('GET', '/api/v1/this-pc', () => {
      const inPool = thisPcAddedAt > 0 && Date.now() - thisPcAddedAt > 5000;
      return {
        in_pool: inPool,
        can_add: !inPool,
        adding: thisPcAddedAt > 0 && !inPool,
        ...(inPool ? { machine_id: 'linuxsrv' } : {}),
      } satisfies Schemas['ThisPc'];
    })
    .on('POST', '/api/v1/this-pc', () => {
      thisPcAddedAt = Date.now();
      return { in_pool: false, can_add: false, adding: true } satisfies Schemas['ThisPc'];
    });
  void machineStateAt;
  void repoId;
}
