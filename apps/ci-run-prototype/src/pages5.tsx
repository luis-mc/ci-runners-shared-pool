// LOOK121: Setup, Doctor, Analytics, Settings and Help, redesigned (review Part 4). Each page has a short first screen:
// the state or the key picture, one primary action at most, and the rest one fold or one sub-page away (CORE-5,
// UX-14, UX-52, UX-86). Live facts come from the same simulated clock as Now, so a machine going offline shows on
// Setup and Doctor within the second it happens. History (14 days) is generated here from the pool's own repos and
// machines; it is demo data and is the same on every reload.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  LinkButton,
  NeedsYou,
  Page,
  PageHeader,
  Pane,
  Status,
  Steps,
  type NeedsYouItem,
  type StatusKind,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  REPOS,
  RUNS,
  clock,
  jobAt,
  machineById,
  machineLoadAt,
  machineStateAt,
  machineWindowAt,
  repoShort,
  type JobDef,
  type MachineDef,
} from './data';
import { ExpandAll, JobRow, useFold } from './parts';
import { machinePath, NOW_PATH } from './pool';
import { useSim } from './sim';

// ---------------------------------------------------------------------------------------------------------------
// Shared bits of the five pages

export const MACHINE_KIND: Record<string, StatusKind> = {
  online: 'ok',
  draining: 'waiting',
  offline: 'failed',
};

export function Live({ text }: { text: string }) {
  return (
    <p className="p-fresh" aria-live="polite">
      <span className="p-fresh__dot" aria-hidden="true">
        ●
      </span>{' '}
      {text}
    </p>
  );
}

/** A small deterministic random source, so the demo history is the same on every reload. */
export function rand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function seedOf(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function p90(values: readonly number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.9))] as number;
}

export function median(values: readonly number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] as number;
}

export const jobSecs = (d: JobDef) => d.steps.reduce((s, x) => s + x.secs, 0);
export const repoPath = (repo: string) => `/pool/repositories/${repo}`;
export const runsOnLine = (labels: readonly string[]) =>
  `runs-on: [self-hosted, ${labels.join(', ')}]`;

/** Every job a repository sent so far, at the moment `t`. */
export function repoJobs(repo: string, t: number) {
  const ids = new Set(RUNS.filter((r) => r.repo === repo).flatMap((r) => r.jobs));
  return JOBS.filter((j) => ids.has(j.id) && j.queuedAt <= t).map((d) => jobAt(d, t));
}

// ---------------------------------------------------------------------------------------------------------------
// Setup: "is my repository using crsp, and what is missing?"

export interface RepoState {
  repo: string;
  kind: StatusKind;
  word: string;
  missing: string;
  machines: string;
  jobs: number;
}

export function repoStateAt(repo: string, t: number): RepoState {
  const jobs = repoJobs(repo, t);
  const stuck = jobs.find(
    (j) => j.state === 'waiting' && j.def.waitReason === 'no_runner_with_labels',
  );
  const drained = jobs.find(
    (j) => j.state === 'waiting' && j.def.waitReason === 'machine_drained',
  );
  const machines = [...new Set(jobs.map((j) => machineById(j.def.machine)?.name ?? ''))]
    .filter(Boolean)
    .join(', ');
  if (stuck)
    return {
      repo,
      kind: 'failed',
      word: 'needs a fix',
      missing: `No online runner has ${stuck.def.labels.join(', ')}: ${stuck.def.name} waits.`,
      machines,
      jobs: jobs.length,
    };
  if (drained)
    return {
      repo,
      kind: 'waiting',
      word: 'waits',
      missing: `${drained.def.name} waits for ${machineById(drained.def.machine)?.name} to come back.`,
      machines,
      jobs: jobs.length,
    };
  return {
    repo,
    kind: 'ok',
    word: 'on the pool',
    missing: 'Nothing.',
    machines,
    jobs: jobs.length,
  };
}

function MachineLine({ m, t }: { m: MachineDef; t: number }) {
  const state = machineStateAt(m, t);
  const load = machineLoadAt(m, t);
  const win = machineWindowAt(m, t);
  return (
    <li>
      <Status kind={MACHINE_KIND[state] ?? 'off'} word={state} />{' '}
      <Link className="ds-link" to={machinePath(m.id)}>
        {m.name}
      </Link>{' '}
      <span className="p-job__where">
        {m.osLabel}, {m.arch}.{' '}
        {state === 'offline'
          ? `Since ${clock(win?.from ?? t)}: ${win?.why ?? 'no heartbeat'}.`
          : state === 'draining'
            ? `Finishes its jobs, then ${win?.why ?? 'stops'}.`
            : `${load.busy} of ${m.slots} slots busy.`}
      </span>
    </li>
  );
}

export function SetupScreen() {
  const { t } = useSim();
  const states = REPOS.map((r) => repoStateAt(r, t));
  const fix = states.filter((s) => s.kind !== 'ok');
  const online = MACHINES.filter((m) => machineStateAt(m, t) === 'online').length;
  const runners = MACHINES.reduce((n, m) => n + m.runners.length, 0);
  const [said, setSaid] = useState('');
  return (
    <Page>
      <PageHeader
        title="Setup"
        lead={`${REPOS.length} repositories use the pool${fix.length ? `, ${fix.length} ${fix.length === 1 ? 'needs' : 'need'} you` : ', all fine'}. ${online} of ${MACHINES.length} machines take jobs.`}
      />
      <Live
        text={`Live. A repository's state changes here the moment its next job does (${clock(t)}).`}
      />
      <div className="p-two">
        <Pane title="Repositories" count={REPOS.length}>
          <ul className="p-plain">
            {fix.map((r) => (
              <li key={r.repo}>
                <Status kind={r.kind} word={r.word} />{' '}
                <Link className="ds-link" to={repoPath(r.repo)}>
                  {repoShort(r.repo)}
                </Link>{' '}
                <span className="p-job__where">{r.missing}</span>
              </li>
            ))}
          </ul>
          {/* The fine ones are one line (UX-86): a name each, each a link to its own page. */}
          <p className="p-fold-line">
            <Status kind="ok" word={`${states.length - fix.length} on the pool`} />{' '}
            {states
              .filter((r) => r.kind === 'ok')
              .map((r, i) => (
                <span key={r.repo}>
                  {i ? ', ' : ''}
                  <Link className="ds-link" to={repoPath(r.repo)}>
                    {repoShort(r.repo)}
                  </Link>
                </span>
              ))}
            .
          </p>
        </Pane>
        <Pane title="Machines" count={MACHINES.length}>
          <ul className="p-plain">
            {MACHINES.map((m) => (
              <MachineLine key={m.id} m={m} t={t} />
            ))}
          </ul>
        </Pane>
      </div>
      <Pane title="More setup">
        <ul className="p-plain">
          <li>
            <b>Runners</b>: {runners} on {MACHINES.length} machines (containers, Tart VMs,
            host services). Add or remove runners per machine.
          </li>
          <li>
            <b>Images and caches</b>: the Linux image and the macOS VM image, built and
            cached on their own; 2 caches, 14 GB.
          </li>
          <li>
            <b>Size and backends</b>: small, medium, large and xl; Docker, Tart, host and
            native Windows allowed.
          </li>
          <li>
            <b>Pool name</b>: crsp-home.
          </li>
        </ul>
      </Pane>
      <ActionBar
        label="Setup"
        status={said || undefined}
        secondary={
          <Button onPress={() => setSaid('Prototype: Add a machine opens its wizard.')}>
            Add a machine
          </Button>
        }
        primary={
          <Button
            kind="primary"
            onPress={() => setSaid('Prototype: Add a repository opens its wizard.')}
          >
            Add a repository
          </Button>
        }
      />
    </Page>
  );
}

/** Setup > one repository: everything a CI user would otherwise look up on GitHub. */
export function RepoSetupScreen() {
  const { t } = useSim();
  const { owner = '', name = '' } = useParams();
  const repo = `${owner}/${name}`;
  const st = repoStateAt(repo, t);
  const runs = RUNS.filter((r) => r.repo === repo);
  const jobs = repoJobs(repo, t);
  // One line per workflow file and runs-on line, with who serves it now.
  const lines = new Map<
    string,
    { file: string; labels: readonly string[]; jobs: string[] }
  >();
  for (const r of runs)
    for (const id of r.jobs) {
      const d = JOBS.find((j) => j.id === id);
      if (!d || !d.labels.length) continue;
      const key = `${r.workflowFile} ${d.labels.join(',')}`;
      const e = lines.get(key) ?? { file: r.workflowFile, labels: d.labels, jobs: [] };
      if (!e.jobs.includes(d.name)) e.jobs.push(d.name);
      lines.set(key, e);
    }
  const servedBy = (labels: readonly string[]) =>
    MACHINES.filter(
      (m) =>
        machineStateAt(m, t) !== 'offline' &&
        m.runners.some((rn) => labels.every((l) => rn.labels.includes(l))),
    ).map((m) => m.name);
  const [said, setSaid] = useState('');
  const first = [...lines.values()][0];
  return (
    <Page>
      <PageHeader title={repoShort(repo)} lead={`${repo}: ${st.word}. ${st.missing}`} />
      <Live
        text={`Live. Checked against the machines that are online now (${clock(t)}).`}
      />
      <Pane title="Where its jobs go" count={lines.size}>
        <ul className="p-plain">
          {[...lines.values()].map((l) => {
            const who = servedBy(l.labels);
            return (
              <li key={`${l.file}${l.labels.join()}`}>
                <Status
                  kind={who.length ? 'ok' : 'failed'}
                  word={who.length ? 'served' : 'no runner'}
                />{' '}
                <code>{runsOnLine(l.labels)}</code> in{' '}
                {l.file.replace('.github/workflows/', '')} (
                {l.jobs.slice(0, 3).join(', ')}
                {l.jobs.length > 3 ? `, ${l.jobs.length - 3} more` : ''}).{' '}
                <span className="p-job__where">
                  {who.length
                    ? `Runs on ${who.join(' or ')}.`
                    : 'No online machine has these labels: bring one back or change the line.'}
                </span>
              </li>
            );
          })}
        </ul>
      </Pane>
      <Pane title="GitHub, checked for you" count={4}>
        <ul className="p-plain">
          <li>
            <Status kind="ok" word="ok" /> The crsp GitHub App is installed on this
            repository.
          </li>
          <li>
            <Status kind="ok" word="ok" /> Actions may use self-hosted runners here.
          </li>
          <li>
            <Status kind="ok" word="ok" /> Its workflows ask for labels the pool knows.
          </li>
          <li>
            <Status kind="ok" word="ok" /> Fork pull requests do not run on the pool
            (private repository).
          </li>
        </ul>
      </Pane>
      <Pane title="Its last jobs" count={jobs.length}>
        <ul className="p-jobs">
          {jobs.slice(-5).map((j) => (
            <JobRow key={j.def.id} job={j} showRun />
          ))}
        </ul>
      </Pane>
      <ActionBar
        label="Repository"
        status={said || undefined}
        secondary={
          <Button
            onPress={() =>
              setSaid(
                'Prototype: turns the pool off for this repository after a question.',
              )
            }
          >
            Turn off
          </Button>
        }
        primary={
          <Button
            kind="primary"
            onPress={() => {
              void navigator.clipboard?.writeText(first ? runsOnLine(first.labels) : '');
              setSaid('The runs-on line is copied.');
            }}
          >
            Copy the runs-on line
          </Button>
        }
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Doctor: "is anything broken, and what do I do?"

interface Check {
  id: string;
  name: string;
  ok: boolean;
  fact: string;
}

function doctorAt(t: number): { items: NeedsYouItem[]; checks: Check[]; since: number } {
  const items: NeedsYouItem[] = [];
  let since = 0;
  for (const m of MACHINES) {
    const s = machineStateAt(m, t);
    const w = machineWindowAt(m, t);
    if (s === 'online') continue;
    since = Math.max(since, w?.from ?? 0);
    const waiting = JOBS.filter(
      (j) => j.machine === m.id && jobAt(j, t).state === 'waiting',
    );
    items.push({
      id: `m-${m.id}`,
      tone: s === 'offline' ? 'problem' : 'note',
      text:
        s === 'offline'
          ? `${m.name} is offline since ${clock(w?.from ?? t)} (${w?.why ?? 'no heartbeat'}). ${waiting.length ? `${waiting.length} ${waiting.length === 1 ? 'job waits' : 'jobs wait'} for it.` : 'No job waits for it yet.'}`
          : `${m.name} is draining for a ${w?.why ?? 'restart'}: it finishes its jobs and takes no new ones.${waiting.length ? ` ${waiting.length} waiting.` : ''}`,
      action: { label: `Open ${m.name}`, to: machinePath(m.id) },
    });
  }
  const mac = MACHINES.find((m) => m.os === 'macos');
  const macWait = mac
    ? JOBS.filter((j) => j.machine === mac.id && jobAt(j, t).state === 'waiting').length
    : 0;
  if (mac && macWait >= 2) {
    items.push({
      id: 'mac-queue',
      tone: 'needs-you',
      text: `${macWait} macOS jobs wait in line for the one ${mac.name}. Add a Mac or a slot to cut the wait.`,
      action: { label: 'See wait by system', to: '/analytics#wait' },
    });
  }
  items.push({
    id: 'leftovers',
    tone: 'needs-you',
    text: '3 runner services on GameRoomPC belong to an old install. They take no jobs; removing them frees the names.',
    action: { label: 'Open GameRoomPC', to: machinePath('gameroompc') },
  });
  const offline = MACHINES.filter((m) => machineStateAt(m, t) === 'offline');
  const checks: Check[] = [
    {
      id: 'machines',
      name: 'Machines reachable',
      ok: offline.length === 0,
      fact: offline.length
        ? `${MACHINES.length - offline.length} of ${MACHINES.length}; ${offline.map((m) => m.name).join(', ')} not`
        : `${MACHINES.length} of ${MACHINES.length}`,
    },
    {
      id: 'runners',
      name: 'Runners registered on GitHub',
      ok: true,
      fact: `${MACHINES.reduce((n, m) => n + m.runners.length, 0)} of ${MACHINES.reduce((n, m) => n + m.runners.length, 0)}`,
    },
    { id: 'app', name: 'GitHub App', ok: true, fact: 'installed, can read Actions' },
    {
      id: 'labels',
      name: 'Every runs-on line has a runner',
      ok: offline.length === 0,
      fact: offline.length
        ? `not while ${offline.map((m) => m.name).join(' and ')} ${offline.length === 1 ? 'is' : 'are'} offline`
        : 'yes',
    },
    {
      id: 'demand',
      name: 'New jobs seen',
      ok: true,
      fact: 'within 1 s from the runners, 15 s from GitHub',
    },
    { id: 'cache', name: 'Caches', ok: true, fact: '14 GB of 60 GB' },
    { id: 'images', name: 'Images', ok: true, fact: 'Linux and macOS images up to date' },
    { id: 'disk', name: 'Disk on every machine', ok: true, fact: 'at least 40 GB free' },
    { id: 'clock', name: 'Clocks in step', ok: true, fact: 'within 1 s' },
    { id: 'install', name: 'crsp itself', ok: true, fact: 'v0.1.28, services running' },
    {
      id: 'leftover',
      name: 'Old runner services',
      ok: false,
      fact: '3 left on GameRoomPC',
    },
  ];
  return { items, checks, since };
}

export function DoctorScreen() {
  const { t } = useSim();
  const { items, checks, since } = doctorAt(t);
  const bad = checks.filter((c) => !c.ok);
  const good = checks.filter((c) => c.ok);
  const problems = items.filter((i) => i.tone === 'problem').length;
  const lead = items.length
    ? `${items.length} ${items.length === 1 ? 'thing needs' : 'things need'} you${problems ? `, ${problems} of them a problem` : ''}. ${good.length} of ${checks.length} checks pass.`
    : `Nothing needs you. All ${checks.length} checks pass.`;
  const first = items.find((i) => i.tone === 'problem') ?? items[0];
  return (
    <Page>
      <PageHeader title="Doctor" lead={lead} />
      <Live
        text={`Live. Checks stream from the machines; the last change was ${clock(since || t)}${since ? ', from the machine' : ''}. No need to run them again.`}
      />
      <NeedsYou items={items} max={4} />
      <Pane title="Checks" count={checks.length}>
        <ul className="p-plain">
          {bad.map((c) => (
            <li key={c.id}>
              <Status kind="failed" word="problem" /> <b>{c.name}</b>: {c.fact}.
            </li>
          ))}
        </ul>
        <details className="ds-details">
          <summary>{good.length} checks pass</summary>
          <ul className="p-plain">
            {good.map((c) => (
              <li key={c.id}>
                <Status kind="ok" word="ok" /> {c.name}: {c.fact}.
              </li>
            ))}
          </ul>
        </details>
      </Pane>
      {first?.action?.to ? (
        <ActionBar
          label="Doctor"
          status={`Fix first: ${typeof first.text === 'string' ? first.text.split('.')[0] : 'the problem'}.`}
          primary={
            <LinkButton kind="primary" to={first.action.to}>
              {first.action.label}
            </LinkButton>
          }
        />
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Help: "how do I …?"

const HOW: readonly { q: string; a: string; to: string; link: string; code?: string }[] =
  [
    {
      q: 'Make a workflow run on the pool',
      a: 'Turn the repository on in Setup, then put this line in the job. crsp checks that a machine has the labels.',
      code: 'runs-on: [self-hosted, crsp-pool, linux, x64]',
      to: '/pool/repositories',
      link: 'Open Repositories',
    },
    {
      q: 'See why my job waits',
      a: 'Pool > Runs shows the reason on the job row: a busy Mac, memory, an offline machine.',
      to: NOW_PATH,
      link: 'Open Now',
    },
    {
      q: 'See why my job failed',
      a: 'Open the job: the failed step, its error line, and whether it was the code or the runner.',
      to: NOW_PATH,
      link: 'Open Now',
    },
    {
      q: 'Re-run a failed job',
      a: 'On the job page, Re-run this job. A flaky test shows as flaky after it passes.',
      to: NOW_PATH,
      link: 'Open Now',
    },
    {
      q: 'Run macOS jobs',
      a: 'Add a Mac in Setup. crsp makes its VM runners; use the macos and arm64 labels.',
      to: '/pool/configuration/machines/add',
      link: 'Open Add a machine',
    },
    {
      q: 'Give CI less of my PC',
      a: 'Change memory and CPU jobs may use. Jobs past the limit wait.',
      to: '/settings/cpu',
      link: 'Change CPU jobs may use',
    },
    {
      q: 'Find slow or flaky builds',
      a: 'Analytics shows run time per repository and the flaky tests.',
      to: '/analytics',
      link: 'Open Analytics',
    },
    {
      q: 'Fix a problem',
      a: 'Doctor lists what needs you, each with its fix.',
      to: '/doctor',
      link: 'Open Doctor',
    },
  ];

export function HelpScreen() {
  const fold = useFold(HOW.map((h) => h.q));
  return (
    <Page>
      <PageHeader
        title="Help"
        lead="Pick what you want to do. Each answer is short and links to the page that does it."
      />
      <Steps
        label="How a job gets run"
        steps={[
          'GitHub starts a run',
          'crsp finds a machine with the labels',
          'A runner takes the job',
          'crsp shows each step live',
        ]}
      />
      <Pane
        title="How do I"
        count={HOW.length}
        actions={
          <ExpandAll
            what="answers"
            allOpen={fold.allOpen}
            allClosed={fold.allClosed}
            onExpand={fold.expandAll}
            onCollapse={fold.collapseAll}
          />
        }
      >
        {HOW.map((h) => (
          <details
            className="ds-details"
            key={h.q}
            open={fold.isOpen(h.q)}
            onToggle={(e) => fold.set(h.q, e.currentTarget.open)}
          >
            <summary>{h.q}</summary>
            <p className="p-fold-line">
              {h.a}{' '}
              <Link className="ds-link" to={h.to}>
                {h.link}
              </Link>
            </p>
            {h.code ? <code className="p-errline">{h.code}</code> : null}
          </details>
        ))}
      </Pane>
      <Pane title="Words">
        <ul className="p-plain">
          <li>
            <b>Run</b>: one start of a workflow, for a push or a pull request.
          </li>
          <li>
            <b>Job</b>: one part of a run; it needs one runner.
          </li>
          <li>
            <b>Runner</b>: the program that takes one job at a time.
          </li>
          <li>
            <b>Machine</b>: a computer in the pool; it has slots.
          </li>
          <li>
            <b>Slot</b>: room for one job on a machine.
          </li>
          <li>
            <b>Label</b>: a word in runs-on; a job goes to a runner with all its labels.
          </li>
          <li>
            <b>Budget</b>: the share of memory and CPU jobs may use.
          </li>
        </ul>
      </Pane>
    </Page>
  );
}
