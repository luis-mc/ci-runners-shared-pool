// LOOK270 (WP5): services, registry, images, caches, GitHub App, doctor, settings, audit, users and the session,
// answered from the prototype's stores (store.ts, registry217.ts, services217data.ts, checks.ts, images218.ts).
// Mutations that have an endpoint call the matching store action, so a click still changes the demo live.
import { MACHINES, REPOS } from '../../../data';
import { demoOn } from '../../../demo';
import { serverChecks, webhookCheck } from '../../../checks';
import {
  REG_ADDRESS,
  FREE_DISK_GB,
  cleanUpNow,
  setMirror,
  usedGb,
} from '../../../registry217';
import type { RegImage } from '../../../registry217';
import { stepNow, type Build } from '../../../services217data';
import { SETTING_DEFS, renamePool, saveSetting, type AuditEntry } from '../../../store';
import type { Mock } from '../fixtures';
import { exact, repoId, type Schemas } from './build';

/** The timers' `enforce` switch (crsp default: off, timers only report). */
let enforceTimers_ = false;
import { isoOf, protoClock } from './clock';
import { missingSystemFails } from './places';
import { registryState, servicesState, storeState } from './stores';
import { saveVar } from './world';
import { DOCTOR_DB_REPOS, jobDatabaseOf, setJobDatabase } from './jobDatabase';

const GIB = 1024 ** 3;
const t = () => protoClock.t;

// --------------------------------------------------------------------------------------------------- session, users

const user = (login: string, role: Schemas['Role'], seen: string): Schemas['User'] => ({
  id: login === 'luis-mc' ? 1 : login.length,
  login,
  role,
  added_at: isoOf(-86400 * 60),
  last_sign_in_at: seen === 'now' ? isoOf(t()) : isoOf(-86400 * 2),
});

// --------------------------------------------------------------------------------------------------- audit

function auditAt(at: string): string {
  const m = /^(Today|Yesterday)\s+(\d+):(\d+)(?::(\d+))?$/.exec(at);
  if (!m) return isoOf(0);
  return protoClock.isoAtClock(
    m[1] === 'Today' ? 0 : -1,
    Number(m[2]),
    Number(m[3]),
    Number(m[4] ?? 0),
  );
}

function apiAudit(e: AuditEntry, i: number, n: number): Schemas['AuditEvent'] {
  const action = e.code.split(' ')[0] ?? 'event';
  const target = /(?:machine|repo|key|image|old)=(\S+)/.exec(e.code)?.[1] ?? '';
  return {
    id: n - i,
    at: auditAt(e.at),
    sentence: e.text,
    kind: e.kind,
    actor: e.who,
    source: e.kind === 'person' ? 'web' : 'agent',
    action,
    target_type: action.split('.')[0] ?? 'pool',
    target_id: target,
    summary: e.text,
    result: 'done',
  };
}

// --------------------------------------------------------------------------------------------------- registry

const SCAN: Record<RegImage['scan'], Schemas['RegistryScanState']> = {
  done: 'done',
  pending: 'queued',
  running: 'scanning',
  failed: 'failed',
};

function apiRegImage(i: RegImage): Schemas['RegistryImageSummary'] {
  return exact<Schemas['RegistryImageSummary']>({
    id: i.id,
    kind: i.kind,
    name: i.name,
    key: i.tag,
    profile: i.profile,
    arch: i.arch,
    state: i.state,
    manifest_digest: `sha256:${i.tag}${'0'.repeat(Math.max(0, 64 - i.tag.length))}`,
    source_repository: i.repos[0],
    branch: i.state === 'variant' ? i.note : undefined,
    size_bytes: Math.round(i.gb * GIB),
    unique_bytes: Math.round(i.uniqueGb * GIB),
    pulls_7_days: i.pulls7,
    last_pull_at: i.lastPull === null ? undefined : isoOf(-i.lastPull * 60),
    keep_until: undefined,
    scan_state: SCAN[i.scan],
    pushed_at: isoOf(-86400 * 3),
    update_found: i.updateBy ? true : undefined,
    unused_days: undefined,
  });
}

const BUILD_STATE: Record<Build['state'], Schemas['ImageBuildState']> = {
  done: 'done',
  running: 'building',
  failed: 'failed',
};

function apiBuild(b: Build): Schemas['ImageBuild'] {
  const now = stepNow(b, t());
  return exact<Schemas['ImageBuild']>({
    id: b.id,
    machine_id:
      MACHINES.find((m) => m.name === b.machine || m.id === b.machine)?.id ?? b.machine,
    machine_name: b.machine,
    profile: b.profile,
    arch: b.arch,
    key: b.image,
    reason: 'layers_changed',
    state: BUILD_STATE[b.state],
    push_state:
      b.state === 'done' ? 'promoted' : b.state === 'failed' ? 'failed' : 'none',
    step:
      b.state === 'running'
        ? now.step
        : b.state === 'done'
          ? b.of
          : Math.max(1, b.of - 1),
    steps_total: b.of,
    step_name:
      b.steps[Math.min(b.steps.length, b.state === 'running' ? now.step : b.of) - 1],
    typical_seconds: b.typical,
    seconds_left: b.state === 'running' ? Math.max(0, b.typical - now.secs) : undefined,
    failure:
      b.state === 'failed'
        ? {
            step: b.steps[b.of - 1] ?? 'build',
            class: 'other',
            why: b.failure ?? 'The build failed.',
          }
        : undefined,
    log_tail: b.tail.join('\n'),
    queued_at: isoOf(-(b.at ?? 600)),
    started_at: isoOf(-(b.at ?? 600)),
    finished_at: b.state === 'running' ? undefined : isoOf(-(b.at ?? 600) + b.secs),
  });
}

function registryOverview(): Schemas['RegistryOverview'] {
  const r = registryState();
  const s = r.settings;
  const std = r.images.filter((i) => i.kind === 'standard').length;
  const cus = r.images.filter((i) => i.kind === 'custom').length;
  const usedStd = usedGb(r, 'standard');
  const usedCus = usedGb(r, 'custom');
  return {
    where: { host: REG_ADDRESS, folder: s.folder, read_only: false, running: true },
    budgets: [
      {
        kind: 'standard',
        limit_bytes: s.stdBudget * GIB,
        used_bytes: Math.round(usedStd * GIB),
        shared_bytes: 0,
        over: usedStd > s.stdBudget,
      },
      {
        kind: 'custom',
        limit_bytes: s.customBudget * GIB,
        used_bytes: Math.round(usedCus * GIB),
        shared_bytes: 0,
        over: usedCus > s.customBudget,
      },
    ],
    last_7_days: {
      pulls: r.images.reduce((n, i) => n + i.pulls7, 0),
      builds_avoided: 31,
      saved_seconds: 5400,
      bytes_pulled: 48 * GIB,
    },
    recommendations: [],
    images: { standard: std, custom: cus },
    in_flight: {
      builds: servicesState().builds.filter((b) => b.state === 'running').length,
      pulls: 0,
      pushes: 0,
    },
    last_cleanup: {
      id: 1,
      trigger: 'weekly',
      state: 'done',
      freed_bytes: Math.round(3.9 * GIB),
      started_at: isoOf(-86400 * 4),
      finished_at: isoOf(-86400 * 4 + 120),
    },
    next_cleanup_at: isoOf(86400 * 3),
  };
}

// --------------------------------------------------------------------------------------------------- caches, images

const cacheKind = (name: string): Schemas['CacheKind'] =>
  /rust|cargo/i.test(name)
    ? 'rust_cache'
    : /go|node|npm|pnpm|gradle|nuget|pip/i.test(name)
      ? 'dependency_cache'
      : 'tool_cache';

function apiCaches(): Schemas['Cache'][] {
  return servicesState().caches.map((c, i) => ({
    id: c.id,
    kind: cacheKind(c.name),
    // LOOK461: the caches stay on the first five machines of the demo; the later ones are the proposal's mixes.
    machine_id: MACHINES[i % Math.min(5, MACHINES.length)]?.id ?? 'linuxsrv',
    runner_name: c.name,
    size_bytes: Math.round(c.gb * GIB),
    cap_bytes: Math.round(servicesState().cacheBudget * GIB),
    entry_count: c.entries,
    state: 'ready',
  }));
}

function apiImages(): Schemas['Image'][] {
  const failed = demoOn('image');
  return MACHINES.filter((m) => m.runners.some((r) => r.backend !== 'native')).map((m) =>
    exact<Schemas['Image']>({
      base_tools: [],
      extra_packages: [],
      id: `img-${m.id}`,
      machine_id: m.id,
      os: m.os,
      base: m.os === 'macos' ? 'macos15-xcode16' : 'crsp-linux 24.04',
      layers: [],
      size_bytes: Math.round((m.os === 'macos' ? 38 : 4.2) * GIB),
      built_at: isoOf(-86400),
      newest: true,
      state: failed && m.os === 'macos' ? 'failed' : 'ready',
      error:
        failed && m.os === 'macos' ? 'The image build failed at step 4 of 6.' : undefined,
      can_act: true,
      built_images: undefined,
      needs_rebuild: undefined,
    }),
  );
}

// --------------------------------------------------------------------------------------------------- doctor

/** LOOK406: fixes the demo has run (a finding id here passes again) and how many times each was tried. */
const resolvedFindings = new Set<string>();
const fixTries = new Map<string, number>();
const fixJobs = new Map<
  string,
  { findingId: string; action: string; at: number; ok: boolean; message: string }
>();
/**
 * OPS124: how often the one check `github.app.permissions` was run on its own ("I did this, check again"). The demo plays
 * GitHub: after the first check the App page still lacks Actions (step 1 open), after the second the App asks for it but
 * the installation has not accepted it (step 2 open), from the third both are done and the issue is gone.
 */
let appPermChecks = 0;
const DEMO_INSTALLATION_ID = 4455667;
const DEMO_APP_SLUG = 'crsp-home';
// LOOK493: crsp waits and asks by itself, so the demo plays GitHub by the clock: the App page is saved 7 s after the steps first opened,
// the installation accepts it 14 s after.
let appPermOpenedAt = 0;
const appPermAsked = () =>
  appPermChecks >= 2 || (appPermOpenedAt > 0 && Date.now() - appPermOpenedAt >= 7000);
const appPermAccepted = () =>
  appPermChecks >= 3 || (appPermOpenedAt > 0 && Date.now() - appPermOpenedAt >= 14000);
/** How long a demo fix shows as running. */
const FIX_RUN_MS = 3500;

type Finding = Schemas['DoctorFinding'];

function finding(f: {
  check: string;
  kind: string;
  id: string;
  name: string;
  severity: Finding['severity'];
  title: string;
  detail: string;
  link?: string;
  admin?: boolean;
  command?: string;
  action?: { id: NonNullable<Finding['action']>['id']; label: string };
  findingId?: string;
  /** LOOK410: what the check looks at, its own short result, the issue's cause-named title and the button that opens `link` (D750 to D753). */
  checkName?: string;
  result?: string;
  issueTitle?: string;
  button?: string;
}): Finding {
  return exact<Finding>({
    check: f.check,
    subject: { kind: f.kind, id: f.id, name: f.name },
    severity: f.severity,
    title: f.title,
    detail: f.detail,
    fix: {
      text: f.detail,
      ...(f.command ? { command: f.command } : {}),
      ...(f.link ? { link: f.link } : {}),
      ...(f.admin !== undefined ? { admin: f.admin } : {}),
      ...(f.button ? { button: f.button } : {}),
      target: f.name,
    },
    needs_admin: Boolean(f.admin),
    ...(f.checkName ? { check_name: f.checkName } : {}),
    ...(f.result ? { result: f.result } : {}),
    ...(f.issueTitle ? { issue_title: f.issueTitle } : {}),
    finding_id: f.findingId ?? f.check,
    items: undefined,
    action: f.action,
    manual: undefined,
    capacity_hint: undefined,
    milestone: 1,
    checked_at: isoOf(t()),
  });
}

/**
 * The issues the demo world shows by default (LOOK406, owner 16 Dec: the prototype shows Doctor with real issues so the UX
 * covers every kind). Each one stays until its fix is run in the demo; `?show=clean` turns them all off.
 */
function seededFindings(): Finding[] {
  const ma = MACHINES[0];
  const mb = MACHINES.find((m) => m.os === 'macos');
  const ml = MACHINES.find((m) => m.os === 'linux');
  const repo = REPOS[0];
  const ru = ma?.runners[1];
  if (!ma || !mb || !ml || !repo || !ru) return [];
  const short = repo.replace(/^[^/]+\//, '');
  const page = (id: string) => `/pool/machines/${id}`;
  return [
    // A fail with a one-click fix (machine).
    finding({
      check: `hb-${ml.id}`,
      kind: 'machine',
      id: ml.id,
      name: ml.name,
      severity: 'fail',
      title: `${ml.name} is draining and takes no new jobs`,
      detail:
        'A person paused it 2 h ago and did not resume it. Jobs for its labels wait on other machines.',
      link: page(ml.id),
      action: { id: 'resume_machine', label: 'Resume' },
      checkName: `${ml.name}: takes new jobs`,
      result: 'draining, paused 2 h ago',
    }),
    // A fail whose fix asks first (machine); the first try fails with a reason, the second works.
    finding({
      check: `disk-${ma.id}`,
      kind: 'machine',
      id: ma.id,
      name: ma.name,
      severity: 'fail',
      title: `${ma.name} has 4 GB free on D:`,
      detail:
        'Docker images and the build cache fill the work drive; jobs fail when it is full.',
      link: page(ma.id),
      admin: true,
      action: { id: 'clean_disk', label: 'Clean up' },
      checkName: `${ma.name}: free disk on D:`,
      result: '4 GB free',
    }),
    // OPS124: the App has no Actions write yet. Its Fix is the guided two-place fix (App permissions, then the installation).
    finding({
      check: 'github.app.permissions',
      kind: 'installation',
      id: String(DEMO_INSTALLATION_ID),
      name: 'luis-mc',
      severity: 'fail',
      title: 'The App needs the new Actions permission on luis-mc',
      detail:
        'Cancel and re-run need Actions at write level. Missing: actions (needs write, has read).',
      link: '/pool/configuration/github',
      admin: true,
      checkName: 'GitHub App has the Actions permission',
      result: 'missing: write (has read)',
    }),
    // A warning on a machine.
    finding({
      check: `ver-${mb.id}`,
      kind: 'machine',
      id: mb.id,
      name: mb.name,
      severity: 'warn',
      title: `${mb.name} runs agent v0.1.26, two versions behind`,
      detail: 'It still works. Update it from Settings > Updates when no job runs on it.',
      link: page(mb.id),
      action: { id: 'update_agent', label: 'Update agent' },
      checkName: `${mb.name}: agent version`,
      result: 'v0.1.26, two behind',
    }),
    // One issue from three failed checks (repository): one cause, so one issue named by it (LOOK410, D750).
    ...(['labels', 'vars', 'webhook'] as const).map((k) =>
      finding({
        check: `${k}-${short}`,
        kind: 'repository',
        id: repo,
        name: short,
        severity: 'fail',
        title:
          k === 'labels'
            ? `${short}: a runs-on line has no runner`
            : k === 'vars'
              ? `${short}: repository variable CRSP_RUNS_ON_WINDOWS is missing`
              : `${short}: no event seen for 3 h`,
        detail:
          'The repository was moved to the pool by hand and some of its setup was left out; its jobs may wait without a runner.',
        link: `/pool/repositories/${repo}`,
        findingId: `repo-${short}`,
        issueTitle: `${short}: setup is incomplete (CRSP_RUNS_ON_WINDOWS missing)`,
        action: { id: 'finish_repository_setup', label: 'Finish setup' },
        checkName:
          k === 'labels'
            ? 'Every runs-on line has a runner'
            : k === 'vars'
              ? 'Repository variable CRSP_RUNS_ON_WINDOWS set'
              : 'Last event seen',
        result:
          k === 'labels'
            ? '1 line has no runner'
            : k === 'vars'
              ? 'missing'
              : 'none for 3 h',
      }),
    ),
    // LOOK493: ONE problem on five repositories ("no online runner carries the labels of X") is five findings with their own ids; the Doctor
    // draws one row for them. Its one action opens the Runners tab of the machine that can make the runner.
    ...REPOS.slice(1, 6).map((full) => {
      const rs = full.replace(/^[^/]+\//, '');
      return finding({
        check: 'repo.runner_labels',
        kind: 'repository',
        id: full,
        name: rs,
        severity: 'fail',
        title: `${rs}: no online runner carries the labels of CRSP_RUNS_ON_WINDOWS`,
        detail:
          'The jobs of this repository ask for a Windows runner. No Windows runner is online, so they wait. Make one on GameRoomPC, the machine that can run it.',
        link: '/pool/machines/gameroompc?tab=runners&add=1&count=1&labels=windows,x64',
        button: 'Open GameRoomPC runners',
        findingId: `runlabels-${rs}`,
        checkName: `${rs}: a Windows runner is online`,
        result: 'no online runner has windows, x64',
      });
    }),
    // LOOK411 (D766): crsp could not heal a failed job by itself: no package was found for the missing command. The button opens the job log.
    finding({
      check: 'image-heal-padevia',
      kind: 'repository',
      id: 'luis-mc/padevia',
      name: 'padevia',
      severity: 'fail',
      title: "crsp could not find the package for 'xyz: command not found' in build",
      detail:
        "The build job of padevia failed with 'xyz: command not found'. crsp found no package that holds it, so it did not rebuild the image or rerun the job. Read the log, then add the tool to the workflow.",
      link: '/jobs/1002',
      button: 'Open the job log',
      checkName: 'A failed job heals by itself',
      result: 'no package found for xyz',
    }),
    // LOOK411 (D763): the job slots advice is a Doctor issue now, not a box on the repository page.
    finding({
      check: 'slots-padevia',
      kind: 'repository',
      id: 'luis-mc/padevia',
      name: 'padevia',
      severity: 'warn',
      title: 'padevia: its job limit held jobs back while slots were free',
      detail:
        'About 14 min a week (estimate). Raise the limit of this repository in its Policy.',
      link: '/pool/repositories/luis-mc/padevia?tab=policy',
      button: 'Review the change',
      checkName: 'The job limit holds no jobs back',
      result: 'held jobs 14 min a week',
    }),
    // A runner.
    finding({
      check: 'listener',
      kind: 'runner',
      id: ru.name,
      name: ru.name,
      severity: 'fail',
      title: `Runner ${ru.name} does not answer`,
      detail:
        'Its listener has not answered for 9 min. Restart the agent on its machine.',
      link: `/pool/runners/${ru.name}`,
      action: { id: 'restart_agent', label: 'Restart agent' },
      checkName: 'Runner listener answers',
      result: 'no answer for 9 min',
    }),
    // LOOK407 (D739): the pool does not send macOS jobs elsewhere, so they fail. The fix is the switch in Where jobs run.
    finding({
      check: 'pool-missing-system',
      kind: 'pool',
      id: 'pool',
      name: 'Pool',
      severity: 'fail',
      title: '2 macOS jobs failed: no machine offers macOS',
      detail:
        'No machine in the pool offers macOS, and the pool is set to not send those jobs to other places, so they fail. In Where jobs run, choose "Send them to the places at once", or add a Mac machine.',
      link: '/pool/configuration/where',
      admin: true,
      button: 'Choose where macOS jobs run',
      checkName: 'macOS jobs have a machine',
      result: '2 jobs failed',
    }),
    // The pool.
    finding({
      check: 'pool-queue',
      kind: 'pool',
      id: 'pool',
      name: 'Pool',
      severity: 'warn',
      title: 'macOS jobs waited 9 min on average today',
      detail:
        'One Mac runs them. Add a Mac machine, or allow a second VM on the Mac mini.',
      link: '/pool/machines/add',
      button: 'Add a Mac machine',
      checkName: 'macOS jobs start within 5 min',
      result: 'waited 9 min on average',
    }),
  ];
}

/** LOOK410: each seeded check's own result once its issue is fixed. */
const PASSED_RESULT: Record<string, string> = {
  'github.app.permissions': 'has Actions: Read and write',
  'pool-missing-system': 'none failed',
  listener: 'answers',
  'pool-queue': 'under 5 min',
};
const passedResult = (check: string): string =>
  PASSED_RESULT[check] ??
  (check.startsWith('hb-')
    ? 'taking jobs'
    : check.startsWith('disk-')
      ? '38 GB free'
      : check.startsWith('ver-')
        ? 'v0.1.28, current'
        : check.startsWith('labels-')
          ? 'all lines matched'
          : check.startsWith('vars-')
            ? 'set'
            : check.startsWith('webhook-')
              ? 'event 2 min ago'
              : 'ok');

// ----------------------------------------------------------------------------------------- the checking run (LOOK-doctor-checking)
/**
 * The demo plays a full run of about 8 s: every check starts 1/n of 6 s after the one before it and takes 150 ms, except
 * three slow ones (the server waits on a machine or on GitHub) that end at about 7.7, 7.9 and 8.3 s. The run answers with a
 * `progress` count, the `checks` plan (each one pending, running or done, with how long a running one has run) and the
 * `findings` of the checks that are done. `?show=firstrun` starts the demo with no run yet.
 */
const RUN_FAST_MS = 150;
const RUN_SPREAD_MS = 6000;
const RUN_SLOW_ENDS = [7700, 7900, 8300];
interface DemoRun {
  id: string;
  at: number;
  cancelledAt?: number;
}
const demoRuns = new Map<string, DemoRun>();
let lastRunIso: string | undefined;
let ranOnce = false;
const firstRun = () => demoOn('firstrun') && !ranOnce;
const slowIndexes = (n: number) => [0.06, 0.2, 0.43].map((x) => Math.floor(n * x));

function planAt(findings: Finding[], ms: number) {
  const n = findings.length;
  const slow = slowIndexes(n);
  return findings.map((f, i) => {
    const start = Math.round((i / n) * RUN_SPREAD_MS);
    const k = slow.indexOf(i);
    const end = k >= 0 ? (RUN_SLOW_ENDS[k] ?? 8000) : start + RUN_FAST_MS;
    const state =
      ms >= end
        ? ('done' as const)
        : ms >= start
          ? ('running' as const)
          : ('pending' as const);
    return {
      check: f.check,
      subject_id: f.subject.id,
      name: f.check_name ?? f.title,
      area: f.subject.kind,
      item: f.fix?.target ?? f.subject.name,
      state,
      ...(state === 'running' ? { running_ms: ms - start } : {}),
      finding: f,
    };
  });
}

function runSnapshot(r: DemoRun) {
  const all = apiFindings();
  const cancelled = r.cancelledAt !== undefined;
  const ms = (r.cancelledAt ?? performance.now()) - r.at;
  const plan = planAt(all, ms);
  const done = plan.filter((p) => p.state === 'done');
  const over = plan.every((p) => p.state === 'done');
  if (over && !cancelled) {
    ranOnce = true;
    lastRunIso = isoOf(t());
  }
  const counts: Record<string, number> = {};
  for (const p of done)
    counts[p.finding.severity] = (counts[p.finding.severity] ?? 0) + 1;
  return {
    id: r.id,
    trigger: 'web' as const,
    state: cancelled
      ? ('cancelled' as const)
      : over
        ? ('done' as const)
        : ('running' as const),
    started_at: isoOf(t() - ms / 1000),
    ...(over || cancelled ? { finished_at: isoOf(t()) } : {}),
    counts,
    progress: { done: done.length, total: plan.length },
    checks: plan.map(({ finding: _f, ...p }) => p),
    findings: done.map((p) => p.finding),
  };
}

/** CRSP964: what Doctor says about the database of each repository whose jobs need one. */
function databaseFindings(): Finding[] {
  return DOCTOR_DB_REPOS.flatMap((name) => {
    const full = REPOS.find((r) => r.endsWith(`/${name}`));
    if (!full) return [];
    const d = jobDatabaseOf(full);
    const open = d.state === 'found';
    const f = finding({
      check: `db-${name}`,
      kind: 'repository',
      id: full,
      name,
      severity: open ? 'warn' : 'ok',
      title: open
        ? `${name}: its tests need a database`
        : `${name}: database for its jobs`,
      detail: open
        ? `${d.evidence.map((e) => `${e.file}, job ${e.job}: ${e.text}`).join('. ')}. No job gets a database yet.`
        : d.state === 'on'
          ? 'Each job gets its own Postgres 16.'
          : 'You said these jobs need no database.',
      link: `/pool/repositories/${full}`,
      ...(open
        ? {
            action: {
              id: 'job_database_on' as NonNullable<Finding['action']>['id'],
              label: 'Give jobs a database',
            },
          }
        : {}),
      checkName: `${name}: database for its jobs`,
      result: open ? 'needed, not on' : d.state === 'on' ? 'on' : 'off',
    });
    return [f];
  });
}

function apiFindings(): Finding[] {
  const checks = [
    ...serverChecks().filter((c) => c.id !== 'webhook'),
    webhookCheck(demoOn('webhook')),
  ];
  // LOOK406: one issue can come from several failed checks. While the webhook fails, the public-address check fails
  // with it, and both carry the issue id `webhook` (the server's `finding_id`), so the To fix tab shows one issue.
  const hookDown = demoOn('webhook');
  const base = checks.map((c0) => {
    const linked = hookDown && c0.id === 'public-addr';
    const c = linked
      ? {
          ...c0,
          ok: false,
          detail:
            'GitHub got no answer from this address on its last 2 deliveries, so crsp cannot rely on the webhook.',
        }
      : c0;
    return exact<Finding>({
      check: c.id,
      subject: { kind: c.group, id: c.target ?? c.id, name: c.target ?? c.group },
      severity: c.ok ? 'ok' : 'fail',
      title: c.name,
      // LOOK410 (D753): the check's own name and result; the cause stays on the issue (`detail`).
      check_name: c.name,
      result: linked ? 'no answer on the last 2 deliveries' : c.fact,
      detail: c.ok ? c.fact : (c.detail ?? c.fact),
      fix: {
        text: c.ok ? c.fact : (c.detail ?? c.fact),
        ...(c.command ? { command: c.command } : {}),
        ...(c.admin !== undefined ? { admin: c.admin } : {}),
        ...(c.target ? { target: c.target } : {}),
      },
      needs_admin: Boolean(c.admin),
      finding_id: linked ? 'webhook' : c.id,
      items: undefined,
      action: undefined,
      manual: undefined,
      capacity_hint: undefined,
      milestone: 1,
      checked_at: isoOf(t()),
    });
  });
  if (demoOn('clean')) return base;
  // A seeded check replaces the passing one of the same id, or is added when there is none.
  const out = [...base];
  for (const s of seededFindings()) {
    const i = out.findIndex(
      (f) =>
        f.check === s.check &&
        (s.check !== 'repo.runner_labels' || f.subject.id === s.subject.id),
    );
    const done =
      resolvedFindings.has(s.finding_id ?? s.check) ||
      (s.check === 'github.app.permissions' && appPermAccepted()) ||
      (s.check === 'pool-missing-system' && !missingSystemFails());
    const next: Finding = done
      ? exact<Finding>({
          ...s,
          severity: 'ok',
          title:
            s.check === 'pool-missing-system'
              ? 'Jobs for a system no machine offers'
              : s.title,
          detail:
            s.check === 'pool-missing-system'
              ? 'The pool sends them to the places in Where jobs run.'
              : 'Fixed just now.',
          result: passedResult(s.check),
          action: undefined,
        })
      : s;
    if (i >= 0) out[i] = next;
    else out.push(next);
  }
  out.push(...databaseFindings());
  return out;
}

// --------------------------------------------------------------------------------------------------- install

let queueNow_: { order: string[]; fair_share: boolean; no_runner_wait_minutes: number } =
  {
    order: ['queued_at'],
    fair_share: false,
    no_runner_wait_minutes: 10,
  };

export function installServices(mock: Mock): void {
  mock
    .on('GET', '/api/v1/me', () => ({
      user: user('luis-mc', demoOn('viewer') ? 'viewer' : 'owner', 'now'),
      csrf: 'proto-csrf',
      github_signin: { state: 'active', expires_at: isoOf(t() + 8 * 3600) },
    }))
    .on('GET', '/api/v1/users', () => ({
      items: servicesState().people.map((p) =>
        user(p.login, p.role, p.seen === 'now' ? 'now' : ''),
      ),
    }))
    .on('GET', '/api/v1/auth/cli/tokens', () => ({
      items: servicesState().tokens.map((k, i) => ({
        id: k.id,
        name: `${k.login} token ${i + 1}`,
        user_id: 1,
        user_login: k.login,
        created_at: isoOf(-86400 * 20),
        expires_at: isoOf(86400 * 60),
      })),
    }))
    .on('GET', '/api/v1/audit', (c: { query: URLSearchParams }) => {
      const all = storeState().audit;
      const kind = c.query.get('kind');
      const rows = all
        .map((e, i) => apiAudit(e, i, all.length))
        .filter((e) => !kind || kind === 'all' || e.kind === kind);
      const from = Number(c.query.get('cursor') ?? 0) || 0;
      const limit = Number(c.query.get('limit') ?? 100) || 100;
      return {
        items: rows.slice(from, from + limit),
        ...(from + limit < rows.length ? { next_cursor: String(from + limit) } : {}),
      };
    })
    .on('GET', '/api/v1/settings', () => {
      const s = storeState().settings;
      return exact<Schemas['Settings']>({
        retention_job_history_days: Number(s.history ?? 90),
        retention_logs_days: Number(s.logs ?? 30),
        retention_audit_days: 365,
        overflow_after_minutes: 10,
        auto_update: true,
        backup_time_local: '03:00',
        backup_keep_days: 7,
        max_event_streams: undefined,
        retention_logs_mib_per_machine: undefined,
        retention_load_raw_hours: undefined,
        fallback_grace_minutes: undefined,
        insights_keep_ci_data: undefined,
        insights_ci_data_days: undefined,
        insights_ci_data_mib_per_repository: undefined,
        insights_test_results_days: undefined,
        insights_resource_samples_days: undefined,
        insights_hold_cap_seconds: undefined,
        insights_guardrail_artifact: undefined,
        insights_update_period: undefined,
        insights_update_every_n_runs: undefined,
        overflow_label: undefined,
        overflow_targets: [
          { kind: 'github_hosted', enabled: s.cloud === 'on', cap_minutes: 600 },
        ],
        overflow_usage: undefined,
      });
    })
    .on('PUT', '/api/v1/settings', (c: { body?: Record<string, unknown> }) => {
      const b = c.body ?? {};
      if (typeof b.retention_job_history_days === 'number')
        saveSetting('history', String(b.retention_job_history_days));
      if (typeof b.retention_logs_days === 'number')
        saveSetting('logs', String(b.retention_logs_days));
      return { ...b };
    })
    .on('GET', '/api/v1/settings/sign-in', () => ({
      idle_minutes: 60,
      max_age_minutes: Number(storeState().settings.signin ?? 12) * 60,
      idle_min_minutes: 5,
      idle_max_minutes: 480,
      max_age_min_minutes: 60,
      max_age_max_minutes: 1440,
      default_idle_minutes: 60,
      default_max_age_minutes: 720,
    }))
    .on('GET', '/api/v1/settings/pool', () => ({
      budget_memory_pct: MACHINES[0]?.memoryBudget ?? 85,
      budget_cpu_pct: MACHINES[0]?.cpuBudget ?? 60,
      size_slots_from_machine: true,
      default_job_slots: 4,
      drain_timeout_minutes: 30,
    }))
    .on('GET', '/api/v1/timer-settings', () => ({
      job_minutes: Number(storeState().settings.timeout ?? 360),
      run_minutes: 360,
      hold_minutes: 30,
      timeout_minutes: 360,
      queued_minutes: 1440,
      startup_minutes: 10,
      enforce: enforceTimers_,
      grace_seconds: 60,
      extend_minutes: 30,
    }))
    .on(
      'PUT',
      '/api/v1/timer-settings',
      (c: { body?: { job_minutes?: number; enforce?: boolean } }) => {
        if (typeof c.body?.job_minutes === 'number')
          saveSetting('timeout', String(c.body.job_minutes));
        if (typeof c.body?.enforce === 'boolean') enforceTimers_ = c.body.enforce;
        return {
          job_minutes: Number(storeState().settings.timeout ?? 360),
          enforce: enforceTimers_,
        };
      },
    )
    .on('GET', '/api/v1/settings/queue', () => queueNow_)
    .on('PUT', '/api/v1/settings/queue', (c: { body?: Record<string, unknown> }) => {
      queueNow_ = { ...queueNow_, ...(c.body ?? {}) } as typeof queueNow_;
      return queueNow_;
    })
    .on('GET', '/api/v1/pool/name', () => ({
      name: storeState().poolName,
      source: 'stored',
      env_override: false,
    }))
    .on('PUT', '/api/v1/pool/name', (c: { body?: { name?: string } }) => {
      renamePool(c.body?.name ?? '');
      return { name: storeState().poolName, source: 'stored', env_override: false };
    })
    .on('GET', '/api/v1/github/installations', () => ({
      items: [
        {
          id: DEMO_INSTALLATION_ID,
          account_login: 'luis-mc',
          account_type: 'User',
          suspended: false,
          repository_selection: 'selected',
          missing_permissions: servicesState()
            .perms.filter((p) => !p.granted)
            .map((p) => p.name),
        },
      ],
      stale: { stale: false },
    }))
    .on('GET', '/api/v1/app/webhook', () => ({
      state: demoOn('webhook') || servicesState().polling ? 'failing' : 'on',
      address: `https://${storeState().settings.address ?? 'crsp.home.lan'}/hooks/github`,
      last_delivery_at: isoOf(t() - 12),
      last_result: demoOn('webhook') ? 'failed' : 'ok',
    }))
    .on('GET', '/api/v1/doctor/findings', () => ({
      items: firstRun() ? [] : apiFindings(),
      ...(firstRun() ? {} : { last_run_at: lastRunIso ?? isoOf(t() - 30) }),
    }))
    .on('GET', '/api/v1/doctor/runs/:runId', (_c: unknown, p: Record<string, string>) => {
      const r = demoRuns.get(p.runId ?? '');
      if (!r) throw new Error('Unknown run.');
      return runSnapshot(r);
    })
    .on(
      'POST',
      '/api/v1/doctor/runs/:runId/cancel',
      (_c: unknown, p: Record<string, string>) => {
        const r = demoRuns.get(p.runId ?? '');
        if (!r) throw new Error('Unknown run.');
        r.cancelledAt ??= performance.now();
        return runSnapshot(r);
      },
    )
    .on(
      'POST',
      '/api/v1/doctor/fixes',
      (c: { body?: { finding_id?: string; action_id?: string; confirm?: boolean } }) => {
        const fid = c.body?.finding_id ?? '';
        const action = c.body?.action_id ?? '';
        const tries = (fixTries.get(fid) ?? 0) + 1;
        fixTries.set(fid, tries);
        // The disk clean-up fails on its first try (a build holds the cache) and works on the second.
        const ok = !(action === 'clean_disk' && tries === 1);
        const id = `fix-${fid}-${tries}`;
        fixJobs.set(id, {
          findingId: fid,
          action,
          at: Date.now(),
          ok,
          message: ok
            ? 'Done.'
            : 'D: could not be cleaned: a build is using the cache. Try again when the machine is idle.',
        });
        return {
          id,
          state: 'running' as const,
          progress: { done: 0, total: 1 },
          message: '',
        };
      },
    )
    .on(
      'GET',
      '/api/v1/doctor/fixes/:fixId',
      (_c: unknown, p: Record<string, string>) => {
        const j = fixJobs.get(p.fixId ?? '');
        if (!j)
          return {
            id: p.fixId ?? '',
            state: 'failed' as const,
            progress: { done: 0, total: 1 },
            message: 'Unknown fix.',
          };
        const over = Date.now() - j.at >= FIX_RUN_MS;
        if (over && j.ok) {
          resolvedFindings.add(j.findingId);
          const db = REPOS.find((r) => j.findingId === `db-${r.replace(/^[^/]+\//, '')}`);
          if (j.action === 'job_database_on' && db) setJobDatabase(db, 'on');
          // LOOK410 (D751): Finish setup writes the variable the repository was missing, so its page reads it back as set.
          const repo = REPOS[0];
          if (j.action === 'finish_repository_setup' && repo)
            saveVar(repoId(repo), 'CRSP_RUNS_ON_WINDOWS', 'self-hosted');
        }
        return {
          id: p.fixId ?? '',
          state: over
            ? j.ok
              ? ('done' as const)
              : ('failed' as const)
            : ('running' as const),
          progress: { done: over ? 1 : 0, total: 1 },
          message: over ? j.message : '',
        };
      },
    )
    .on('GET', '/api/v1/github/grant', () => {
      if (appPermOpenedAt === 0) appPermOpenedAt = Date.now();
      const web = 'https://github.com';
      const askDone = appPermAsked();
      const acceptDone = appPermAccepted();
      return {
        ready: acceptDone,
        ...(acceptDone ? {} : { next: askDone ? ('accept' as const) : ('ask' as const) }),
        missing: acceptDone ? [] : ['actions'],
        installation_id: DEMO_INSTALLATION_ID,
        steps: [
          { id: 'install' as const, done: true, permissions: [] },
          {
            id: 'ask' as const,
            done: askDone,
            permissions: askDone ? [] : ['actions'],
            url: `${web}/settings/apps/${DEMO_APP_SLUG}/permissions`,
          },
          {
            id: 'accept' as const,
            done: acceptDone,
            permissions: acceptDone ? [] : ['actions'],
            url: `${web}/settings/installations/${DEMO_INSTALLATION_ID}`,
          },
        ],
      } satisfies Schemas['GithubGrant'];
    })
    .on(
      'POST',
      '/api/v1/doctor/runs',
      async (c: { body?: { scope?: { checks?: string[] } } }) => {
        if (c.body?.scope?.checks?.includes('github.app.permissions')) {
          // The demo asks GitHub: a short wait, so the busy state shows.
          await new Promise((r) => setTimeout(r, 1200));
          appPermChecks += 1;
        }
        if (!c.body?.scope?.checks) {
          const r: DemoRun = {
            id: `run-${Math.round(performance.now())}`,
            at: performance.now(),
          };
          demoRuns.set(r.id, r);
          return runSnapshot(r);
        }
        const findings = apiFindings();
        const counts: Record<string, number> = {};
        for (const f of findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
        return {
          id: `run-${Math.round(t())}`,
          trigger: 'web' as const,
          state: 'done' as const,
          started_at: isoOf(t()),
          finished_at: isoOf(t()),
          worst: findings.some((f) => f.severity === 'fail')
            ? ('fail' as const)
            : ('ok' as const),
          counts,
          findings,
        } satisfies Schemas['DoctorRun'];
      },
    )
    .on('GET', '/api/v1/images', () => ({ items: apiImages() }))
    .on('GET', '/api/v1/caches', () => ({ items: apiCaches() }))
    .on('GET', '/api/v1/caches/hub', () => {
      const v = servicesState();
      const caches = apiCaches();
      const used = caches.reduce((n, c) => n + c.size_bytes, 0);
      const hits = v.caches.reduce((n, c) => n + c.hits, 0);
      const misses = v.caches.reduce((n, c) => n + c.misses, 0);
      return {
        settings: {
          actions_cache: true,
          git_mirror: true,
          registry_mirror: registryState().mirrorOn,
          package_proxy: true,
          budget_gib: v.cacheBudget,
        },
        budget_bytes: v.cacheBudget * GIB,
        used_bytes: used,
        cards: (
          ['actions_cache', 'git_mirror', 'registry_mirror', 'package_proxy'] as const
        ).map((kind, i) => ({
          kind,
          on: kind !== 'registry_mirror' || registryState().mirrorOn,
          size_bytes: Math.round(used / 4),
          entry_count: 40 + i * 12,
          hits: Math.round(hits / 4),
          misses: Math.round(misses / 4),
          served_bytes: Math.round(used / 3),
          status: 'ok' as const,
          wipe_id: caches[i]?.id ?? kind,
        })),
        hits,
        misses,
        served_bytes: Math.round(used * 2),
        warm_machines: MACHINES.length - 1,
        repos: REPOS.slice(0, 6).map((r, i) => ({
          repo: r,
          hits: 90 - i * 8,
          misses: 5 + i,
          size_bytes: Math.round((used / 8) * (1 - i / 8)),
          warmth: 0.9 - i * 0.07,
        })),
      } satisfies Schemas['CacheHub'];
    })
    .on('GET', '/api/v1/registry/overview', () => registryOverview())
    .on('GET', '/api/v1/registry/images', () => ({
      items: registryState().images.map(apiRegImage),
    }))
    .on('GET', '/api/v1/registry/builds', () => ({
      items: servicesState().builds.map(apiBuild),
    }))
    .on('POST', '/api/v1/registry/cleanup', () => {
      cleanUpNow();
      return {
        id: 2,
        trigger: 'now',
        state: 'running',
        freed_bytes: 0,
        started_at: isoOf(t()),
      };
    })
    .on('PUT', '/api/v1/registry/mirror', (c: { body?: { enabled?: boolean } }) => {
      setMirror(Boolean(c.body?.enabled));
      return {};
    });
  void FREE_DISK_GB;
  void SETTING_DEFS;
  void repoId;
}
