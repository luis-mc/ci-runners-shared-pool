// LOOK368 (D90, D96; RES23 section 4 step 2), redesigned in LOOK370 and again in LOOK422 (D781, D788, D805; LOOK414 round 3, N3, N5, N6, N8):
// the Review and the Done of Turn on the pool, for every repository at once. In one look:
//   1. Where the jobs run: one table of the jobs by system across the repositories, placed on the machines that are in the pool
//      (Linux: a fresh container per job; Windows and macOS: a runner crsp sets up and sizes itself). A job no machine can take keeps
//      its runs-on line and stays on GitHub, as a row state with a link to add the machine. Nothing is asked: there are no answers.
//   2. What these jobs need, the pull requests (one table), the public repositories, and one sentence about secrets.
// Done reads the same table again and says what runs now and what runs after the pull requests are merged (never one tense for both);
// "Merge them for me" is the person's press (D805) and falls back to "Open on GitHub" for a repository that asks for a review.
// Shared parts only (Pane, Table, Status, StatusRows, Message, Button); words from words.ts.
import {
  Button,
  Cluster,
  ExternalButton,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  StatusRow,
  StatusRows,
  Table,
  Text,
  type Column,
  type StatusKind,
} from '@snap/ui';
import { useEffect, useRef, useState } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { Load } from '../common';
import { runPath } from '../crsp/common/paths';
import { allRepositories, type Repository } from '../repositories/plans';
import { useRepoIssues } from '../crsp/setup/repositories/repoIssues';
import { modelGet, modelPost, type PoolReview } from './api';
import { MODEL_WORDS as W, SIZE_SHORT, SYSTEM_WORD, type System } from './words';

const reviewPath = (id: number) => `/api/v1/repositories/${id}/pool-review`;

const short = (full: string) => full.split('/').pop() ?? full;

/** Under D781 crsp sets up and sizes the runners itself: the button never says it adds one. */
export const keptToAdd = (_r: PoolReview): number => 0;

/** One row of the table: a system's jobs of one repository and where they run. */
interface Line {
  key: string;
  system: string;
  repo: string;
  repoId: number;
  jobs: number;
  where: string;
  kind: StatusKind;
  word: string;
  /** A way to make the job runnable: add the machine it needs. */
  link?: { to: string; label: string } | undefined;
  /** The machine these jobs run on (LOOK424: Done names the machines no job runs on, and the ones still joining). */
  machine?: string | undefined;
  /** LOOK424 (D807): the machine is still joining: the jobs start when it is Ready. */
  joining?: boolean | undefined;
  /** LOOK426 (D808): the jobs run on `machine` meanwhile; this is the machine they are planned for (they move there when it is Ready). */
  plannedMachine?: string | undefined;
  onPool: boolean;
  /** Done: the pull request is not merged yet, so the jobs run on the pool after the merge. */
  after?: boolean;
}

const ORDER: Record<string, number> = { linux: 0, windows: 1, macos: 2 };

/** What the plan makes of each need (Review), or what is true now (Done: `online` names the systems with a runner up). */
function linesOf(
  reviews: readonly PoolReview[],
  done?: {
    online: ReadonlySet<string>;
    /** `<machine>|<system>` of each runner that is online. */ saved: ReadonlySet<number>;
    merged: ReadonlySet<number>;
  },
): Line[] {
  const out: (Line & { order: number })[] = [];
  for (const r of reviews) {
    for (const it of r.items) {
      if (it.kind === 'hosted_label' || it.kind === 'cant_tell') continue;
      const base = {
        key: `${r.repository_id}:${it.id}`,
        repo: short(r.full_name),
        repoId: r.repository_id,
        jobs: it.jobs,
      };
      const os: System = it.kind === 'linux' || it.kind === 'needs_kvm' ? 'linux' : it.os;
      const stays = { kind: 'info' as const, word: W.state.stays, onPool: false };
      let l: Omit<Line, 'key' | 'repo' | 'repoId' | 'jobs' | 'system'>;
      switch (it.kind) {
        case 'linux':
          l = it.machine
            ? {
                where: it.kvm
                  ? W.whereLinuxKvm(it.machine.name, it.ready !== false, it.interim?.name)
                  : W.whereLinux(
                      it.machine.name,
                      '',
                      it.up_to,
                      it.ready !== false,
                      it.interim?.name,
                    ),
                kind: 'ok',
                word: W.state.ready,
                onPool: true,
                machine: it.interim?.name ?? it.machine.name,
                joining: it.ready === false && !it.interim,
                plannedMachine: it.interim ? it.machine.name : undefined,
              }
            : {
                where: W.whereLinuxNone,
                ...stays,
                link: { to: '/pool/machines/add?os=linux', label: W.addFor('linux') },
              };
          break;
        case 'needs_kvm':
          l = { where: W.whereNeedsKvm(it.machine), ...stays };
          break;
        case 'kept_ready':
          l = {
            where: it.new
              ? W.whereKeptNew(it.machine, it.ready !== false)
              : W.whereKept(it.machine, it.ready !== false),
            kind: 'ok',
            word: W.state.ready,
            onPool: true,
            machine: it.machine,
            joining: it.ready === false,
          };
          break;
        case 'no_machine':
          l = {
            where: W.whereNoMachine(os),
            ...stays,
            link: { to: `/pool/machines/add?os=${os}`, label: W.addFor(os) },
          };
          break;
        case 'too_large':
          l = {
            where: W.whereTooBig(it.size, os),
            ...stays,
            link: { to: `/pool/machines/add?os=${os}`, label: W.addBigger },
          };
          break;
        case 'public_kept':
          l = { where: W.wherePublic, ...stays };
          break;
      }
      if (done && l.onPool) {
        // Done says only what is true now: the setting saved, the runner online, and the pull request merged.
        if (!done.saved.has(r.repository_id))
          l = { ...l, kind: 'waiting', word: W.state.notSaved, onPool: false };
        else if (l.joining)
          l = { ...l, kind: 'waiting', word: W.state.startsWhenReady, onPool: false };
        else if (os !== 'linux' && !done.online.has(`${l.machine}|${os}`))
          l = { ...l, kind: 'waiting', word: W.state.waitsRunner, onPool: false };
        else if (!done.merged.has(r.repository_id))
          l = { ...l, kind: 'waiting', word: W.state.after, onPool: false, after: true };
        else l = { ...l, kind: 'ok', word: W.state.runs };
      }
      out.push({ ...base, ...l, system: SYSTEM_WORD[os], order: ORDER[os] ?? 9 });
    }
  }
  return out.sort((a, b) => a.order - b.order || a.repo.localeCompare(b.repo));
}

/** The one table of the jobs by system: the Review's and the Done's (one part, CORE-1). */
function JobsTable({
  lines,
  byRepository = false,
}: {
  lines: readonly Line[];
  /** The Review: one row for each repository (its systems in one line, no State column); Done: one row for each system and its state. */ byRepository?: boolean;
}) {
  if (byRepository) {
    const repos = [...new Set(lines.map((l) => l.repoId))].map((id) => {
      const mine = lines.filter((l) => l.repoId === id);
      return {
        id,
        repo: mine[0]!.repo,
        where: W.repoWhere(
          mine.map((l) => ({ system: l.system, jobs: l.jobs, where: l.where })),
        ),
        link: mine.find((l) => l.link)?.link,
      };
    });
    const rcols: Column<(typeof repos)[number]>[] = [
      { id: 'repo', header: W.colRepository, cell: (r) => r.repo, line: 1 },
      {
        id: 'where',
        header: W.colRunsOn,
        cell: (r) => r.where,
        wrap: true,
        line: 3,
        grow: 4,
      },
      ...(repos.some((r) => r.link)
        ? [
            {
              id: 'link',
              header: '',
              cell: (r: (typeof repos)[number]) =>
                r.link ? <LinkButton to={r.link.to}>{r.link.label}</LinkButton> : null,
              line: 2 as const,
            },
          ]
        : []),
    ];
    return (
      <Table
        caption={W.whereCaption}
        columns={rcols}
        rows={repos}
        rowKey={(r) => String(r.id)}
        fold="lines"
      />
    );
  }
  // One repository: its name is the page's already, so the column is left out (no repeat).
  const many = new Set(lines.map((l) => l.repo)).size > 1;
  const cols: Column<Line>[] = [
    { id: 'system', header: W.colSystem, cell: (l) => l.system, line: 1 },
    ...(many
      ? [
          {
            id: 'repo',
            header: W.colRepository,
            cell: (l: Line) => l.repo,
            line: 1 as const,
          },
        ]
      : []),
    { id: 'jobs', header: W.colJobs, cell: (l) => l.jobs, line: 1, end: true },
    {
      id: 'where',
      header: W.colRunsOn,
      cell: (l) => l.where,
      wrap: true,
      line: 3,
      grow: 3,
    },
    {
      id: 'state',
      header: W.colState,
      cell: (l: Line) => <Status kind={l.kind} word={l.word} />,
      line: 2,
    },
    ...(lines.some((l) => l.link)
      ? [
          {
            id: 'link',
            header: '',
            cell: (l: Line) =>
              l.link ? <LinkButton to={l.link.to}>{l.link.label}</LinkButton> : null,
            line: 2 as const,
          },
        ]
      : []),
  ];
  return (
    <Table
      caption={W.whereCaption}
      columns={cols}
      rows={lines}
      rowKey={(l) => l.key}
      fold="lines"
    />
  );
}

/** Not moved to the pool: GitHub's own labels and jobs crsp cannot read, one line and one action each. */
function NotTaken({ reviews }: { reviews: readonly PoolReview[] }) {
  const rows = reviews.flatMap((r) =>
    r.items.flatMap((it) =>
      it.kind === 'hosted_label'
        ? [
            <StatusRow
              key={`${r.repository_id}:${it.id}`}
              kind="info"
              word={W.state.stays}
              title={W.notTakenHosted(short(r.full_name), it.jobs, it.label)}
              actions={
                <LinkButton to={`/pool/repositories/${r.full_name}#runs-on-pr`}>
                  {W.openSwitch}
                </LinkButton>
              }
            />,
          ]
        : it.kind === 'cant_tell'
          ? [
              <StatusRow
                key={`${r.repository_id}:${it.id}`}
                kind="off"
                word={W.status.cantTell}
                title={W.notTakenCantTell(short(r.full_name), it.jobs, it.what)}
                actions={<LinkButton to="/doctor">{W.openDoctor}</LinkButton>}
              />,
            ]
          : [],
    ),
  );
  if (rows.length === 0) return null;
  return (
    <Pane title={W.notTakenTitle} count={rows.length}>
      <StatusRows label={W.notTakenTitle}>{rows}</StatusRows>
    </Pane>
  );
}

/** One state of the pull request of Turn on, read from the controller (D779). */
interface SwitchPr {
  state: 'none' | 'open' | 'merged';
  number?: number;
  url?: string;
  /** D805: crsp tried to merge it and the repository's branch protection asks for a review. */
  needs_review?: boolean;
}

/**
 * LOOK418, LOOK422 (N5, N8; D779, D798, D799): what else Turn on does, lean: what the jobs need (one row per repository), the pull
 * requests as one table, the public repositories by name (organization setting; forks stay on GitHub-hosted runners), and one
 * sentence about secrets (they stay in GitHub).
 */
function ReviewNotes({ reviews }: { reviews: readonly PoolReview[] }) {
  const prs = reviews.filter((r) => r.pull_request);
  const publics = reviews.filter((r) => r.visibility === 'public');
  const withSecrets = reviews.filter((r) => (r.secrets?.length ?? 0) > 0);
  const facts = reviews.filter((r) => (r.facts?.length ?? 0) > 0);
  const prCols: Column<PoolReview>[] = [
    { id: 'repo', header: W.colRepository, cell: (r) => short(r.full_name), line: 1 },
    {
      id: 'change',
      header: W.colPullRequest,
      cell: (r) => W.prLine(r.pull_request!.lines),
      wrap: true,
      line: 3,
      grow: 3,
    },
  ];
  const needCols: Column<PoolReview>[] = [
    { id: 'repo', header: W.colRepository, cell: (r) => short(r.full_name), line: 1 },
    {
      id: 'need',
      header: W.colNeeds,
      cell: (r) => (r.facts ?? []).join(' '),
      wrap: true,
      line: 3,
      grow: 3,
    },
  ];
  return (
    <>
      {facts.length > 0 ? (
        <Pane title={W.needsTitle}>
          <Table
            caption={W.needsCaption}
            columns={needCols}
            rows={facts}
            rowKey={(r) => String(r.repository_id)}
            fold="lines"
          />
        </Pane>
      ) : null}
      {prs.length > 0 ? (
        <Pane title={W.prTitle}>
          <Stack>
            <Text tone="muted">{W.prLead}</Text>
            <Table
              caption={W.prCaption}
              columns={prCols}
              rows={prs}
              rowKey={(r) => String(r.repository_id)}
              fold="lines"
            />
          </Stack>
        </Pane>
      ) : null}
      {publics.length > 0 ? (
        <Pane title={W.publicTitle}>
          <Text>{W.publicOrg(publics.map((r) => short(r.full_name)))}</Text>
        </Pane>
      ) : null}
      {withSecrets.length > 0 ? (
        <Pane title={W.secretsTitle}>
          <Text>
            {W.secretsAll(
              withSecrets.map((r) => ({
                repo: short(r.full_name),
                names: r.secrets ?? [],
              })),
            )}
          </Text>
        </Pane>
      ) : null}
    </>
  );
}

const loadAll = (
  client: ReturnType<typeof useClient>,
  ids: readonly number[],
  signal: AbortSignal,
) => Promise.all(ids.map((id) => modelGet<PoolReview>(client, reviewPath(id), signal)));

export function PoolOnReview({
  ids,
  onRead,
}: {
  ids: readonly number[];
  /** Every Review was read: the wizard turns its Apply on. */
  onRead: (reviews: readonly PoolReview[]) => void;
}) {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) => loadAll(client, ids, signal),
    [ids.join(',')],
  );
  const loaded = result.state === 'ready' ? result.data : undefined;
  useEffect(() => {
    if (loaded) onRead(loaded);
  }, [loaded]);
  return (
    <Load result={result} what="the workflow files" reload={reload}>
      {(reviews) => (
        <Stack>
          <Pane title={W.whereTitle}>
            <Stack>
              <Text tone="muted">{W.whereLead}</Text>
              <JobsTable lines={linesOf(reviews)} byRepository />
            </Stack>
          </Pane>
          <ReviewNotes reviews={reviews} />
          <NotTaken reviews={reviews} />
        </Stack>
      )}
    </Load>
  );
}

interface TestJob {
  repository_id: number;
  job_id: number;
  name: string;
  state: 'queued' | 'running' | 'passed';
  machine: string;
  seconds: number;
}

/** The pull request of each repository, read again every 5 s while one is open (the demo plays the webhook). */
function usePrs(ids: readonly number[]) {
  const client = useClient();
  const [tick, setTick] = useState(0);
  const { result } = useLoad(
    async (signal) =>
      Promise.all(
        ids.map(
          async (id) =>
            [
              id,
              await modelGet<SwitchPr>(
                client,
                `/api/v1/repositories/${id}/switch-pr`,
                signal,
              ),
            ] as const,
        ),
      ),
    [ids.join(',')],
    [tick],
  );
  const prs =
    result.state === 'ready' ? new Map(result.data) : new Map<number, SwitchPr>();
  const anyOpen = [...prs.values()].some((p) => p.state === 'open');
  useEffect(() => {
    if (!anyOpen) return;
    const t = setInterval(() => setTick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, [anyOpen]);
  return { prs, refresh: () => setTick((n) => n + 1) };
}

/** LOOK418 (F8, D800): the test jobs of the repositories, started by one press, read every second until they have all passed. */
function useTestJobs(ids: readonly number[]) {
  const client = useClient();
  const [jobs, setJobs] = useState<readonly TestJob[]>([]);
  const start = useCommand(async () => {
    const r = await modelPost<{ items: TestJob[] }>(client, '/api/v1/test-jobs', {
      repository_ids: ids,
    });
    setJobs(r.items);
  });
  const active = jobs.some((j) => j.state !== 'passed');
  useEffect(() => {
    if (jobs.length === 0 || !active) return;
    const t = setInterval(() => {
      void modelGet<{ items: TestJob[] }>(
        client,
        `/api/v1/test-jobs?repository_ids=${ids.join(',')}`,
      ).then((r) => setJobs(r.items));
    }, 1000);
    return () => clearInterval(t);
  }, [jobs.length, active]);
  return { jobs, start };
}

/** LOOK418 (F8, D800): "Run a test job now": one small job per repository, shown live: queued, running on a machine, passed. */
function FirstJob({
  reviews,
  jobs,
  start,
  prsOpen,
}: {
  reviews: readonly PoolReview[];
  jobs: readonly TestJob[];
  start: { busy: boolean; error: string | undefined; run: () => Promise<unknown> };
  prsOpen: number;
}) {
  const name = (id: number) =>
    short(reviews.find((r) => r.repository_id === id)?.full_name ?? '');
  const cols: Column<TestJob>[] = [
    { id: 'repo', header: W.colRepository, cell: (j) => name(j.repository_id), line: 1 },
    {
      id: 'state',
      header: W.colState,
      cell: (j) => (
        <Status
          kind={
            j.state === 'passed' ? 'ok' : j.state === 'running' ? 'running' : 'waiting'
          }
          word={
            j.state === 'passed'
              ? W.jobPassed
              : j.state === 'running'
                ? W.jobRunning
                : W.jobQueued
          }
        />
      ),
      line: 2,
    },
    {
      id: 'machine',
      header: W.colMachine,
      cell: (j) => (j.state === 'queued' ? W.jobWaitMachine : W.jobOnMachine(j.machine)),
      line: 3,
      grow: 2,
    },
    {
      id: 'open',
      header: '',
      cell: (j) => (
        <LinkButton to={runPath(j.job_id, j.job_id)}>{W.openInPool}</LinkButton>
      ),
      line: 2,
    },
  ];
  return (
    <Pane title={W.firstJobTitle}>
      <Stack>
        <Text tone="muted">{W.firstJobLead(prsOpen)}</Text>
        {jobs.length === 0 ? (
          <Button
            onPress={() => void start.run()}
            busy={start.busy}
            busyLabel={W.runningTestJob}
          >
            {W.runTestJob}
          </Button>
        ) : (
          <Table
            caption={W.firstJobCaption}
            columns={cols}
            rows={jobs}
            rowKey={(j) => String(j.job_id)}
            fold="lines"
          />
        )}
        {start.error ? <Message tone="problem">{start.error}</Message> : null}
      </Stack>
    </Pane>
  );
}

/** What the sticky bar of the wizard's Done presses (LOOK424, R3-10): the next action not done yet. Absent: Open the overview. */
export interface DoneNext {
  label: string;
  onPress: () => void;
}

/**
 * Done of Turn on, self-contained (LOOK422): it takes the repositories Turn on turned on (`ids`) and reads everything else itself, so a
 * first-run page can mount it as its last step. LOOK424 (R3-10): the sentence, then the pull requests with "Merge them for me" (D805),
 * then the first job, and last the table of where the jobs run, so on a phone the next action is in the first screen. `onNext` tells the
 * wizard's sticky bar which action is next: Merge them for me, then Run a test job now, then (nothing) Open the overview.
 */
export function PoolOnDone({
  ids,
  onNext,
}: {
  ids: readonly number[];
  onNext?: ((n: DoneNext | undefined) => void) | undefined;
}) {
  const client = useClient();
  const { prs, refresh } = usePrs(ids);
  const { issuesOf } = useRepoIssues();
  // LOOK424 (D807): a machine that is still joining gets its jobs when it is Ready, so Done reads the table again every 3 s while one waits.
  const [again, setAgain] = useState(0);
  const { result, reload } = useLoad(
    async (signal) => {
      const [reviews, repos, runners, machines] = await Promise.all([
        loadAll(client, ids, signal),
        allRepositories(client, {}, signal),
        unwrap(client.GET('/api/v1/runners')),
        unwrap(client.GET('/api/v1/machines')),
      ]);
      return {
        reviews,
        repos: repos.items,
        runners: runners.items,
        machines: machines.items,
      };
    },
    [ids.join(',')],
    [again],
  );
  const waitingForMachine =
    result.state === 'ready' &&
    result.data.reviews.some((r) =>
      r.items.some(
        (it) => (it.kind === 'linux' || it.kind === 'kept_ready') && it.ready === false,
      ),
    );
  useEffect(() => {
    if (!waitingForMachine) return;
    const t = setInterval(() => setAgain((n) => n + 1), 3000);
    return () => clearInterval(t);
  }, [waitingForMachine]);
  const merge = useCommand(async (repositoryIds: readonly number[]) => {
    await modelPost(client, '/api/v1/switch-prs/merge', {
      repository_ids: repositoryIds,
    });
    refresh();
  });
  const { jobs, start } = useTestJobs(ids);
  const data = result.state === 'ready' ? result.data : undefined;
  const open = data
    ? data.reviews.filter(
        (r) => r.pull_request && prs.get(r.repository_id)?.state === 'open',
      )
    : [];
  const mergeable = open.filter((r) => !prs.get(r.repository_id)?.needs_review);
  // The sticky bar presses the next action not done yet.
  const mergeNow = () => {
    if (!merge.busy) void merge.run(mergeable.map((r) => r.repository_id));
  };
  const startNow = () => {
    if (!start.busy) void start.run();
  };
  const press = useRef({ mergeNow, startNow });
  press.current = { mergeNow, startNow };
  const nextLabel = !data
    ? undefined
    : mergeable.length > 0
      ? W.mergeThem
      : jobs.length === 0
        ? W.runTestJob
        : undefined;
  useEffect(() => {
    onNext?.(
      nextLabel === undefined
        ? undefined
        : {
            label: nextLabel,
            onPress: () =>
              nextLabel === W.mergeThem
                ? press.current.mergeNow()
                : press.current.startNow(),
          },
    );
  }, [nextLabel]);
  return (
    <Load result={result} what="where the jobs run" reload={reload}>
      {({ reviews, repos, runners, machines }) => {
        const saved = new Set(
          repos
            .filter((r: Repository) => ids.includes(r.id))
            .filter(
              (r) =>
                r.pool_on &&
                r.variables.some((v) => v.name.startsWith('CRSP_RUNS_ON_')) &&
                r.variables.every((v) => v.status === 'ok'),
            )
            .map((r) => r.id),
        );
        const online = new Set(
          runners
            .filter((x) => x.state === 'idle' || x.state === 'busy')
            .map((x) => `${x.machine_name}|${String(x.os ?? '').toLowerCase()}`),
        );
        const withPr = reviews.filter((r) => r.pull_request);
        // A repository with no pull request, or whose pull request is merged, runs on the pool; one with an open pull request runs after the merge.
        const merged = new Set(
          reviews
            .filter((r) => !open.some((o) => o.repository_id === r.repository_id))
            .map((r) => r.repository_id),
        );
        const lines = linesOf(reviews, { online, saved, merged });
        const now = lines
          .filter((l) => l.word === W.state.runs)
          .reduce((n, l) => n + l.jobs, 0);
        const after = lines.filter((l) => l.after).reduce((n, l) => n + l.jobs, 0);
        // One sentence for each machine that is not ready (its jobs start when it is), with the job total.
        const forMachine = new Map<string, number>();
        for (const l of lines)
          if (
            (l.word === W.state.startsWhenReady || l.word === W.state.waitsRunner) &&
            l.machine
          )
            forMachine.set(l.machine, (forMachine.get(l.machine) ?? 0) + l.jobs);
        // LOOK426 (D808): what a Ready machine runs meanwhile for a machine that is still joining, one sentence for each pair.
        const meanwhile = new Map<
          string,
          { n: number; machine: string; planned: string }
        >();
        for (const l of lines)
          if (l.plannedMachine && l.machine) {
            const k = `${l.machine}|${l.plannedMachine}`;
            meanwhile.set(k, {
              machine: l.machine,
              planned: l.plannedMachine,
              n: (meanwhile.get(k)?.n ?? 0) + l.jobs,
            });
          }
        const stay = lines
          .filter((l) => l.word === W.state.stays || l.word === W.state.waits)
          .reduce((n, l) => n + l.jobs, 0);
        const notSaved = reviews.filter((r) => !saved.has(r.repository_id));
        // The machines that are online and have no job now: the spare ones.
        const used = new Set(lines.map((l) => l.machine).filter(Boolean));
        const spare = machines
          .filter((m) => m.state === 'active' && !used.has(m.name))
          .map((m) => m.name);
        // One sentence from the sources of the repository pages: the issues of Doctor count, the pull request state counts.
        const issues = reviews.flatMap((r) =>
          issuesOf(r.full_name).map((p) => ({ repo: short(r.full_name), p })),
        );
        const prCols: Column<PoolReview>[] = [
          {
            id: 'repo',
            header: W.colRepository,
            cell: (r) => short(r.full_name),
            line: 1,
          },
          {
            id: 'pr',
            header: W.colPullRequest,
            cell: (r) => {
              const p = prs.get(r.repository_id);
              return p && p.state !== 'none'
                ? `#${p.number}: ${W.prLine(r.pull_request!.lines)}`
                : W.prLine(r.pull_request!.lines);
            },
            wrap: true,
            line: 3,
            grow: 3,
          },
          {
            id: 'state',
            header: W.colState,
            cell: (r) => {
              const p = prs.get(r.repository_id);
              return p?.state === 'merged' ? (
                <Status kind="ok" word={W.prMerged} />
              ) : p?.needs_review ? (
                <Status kind="waiting" word={W.prNeedsReview} />
              ) : (
                <Status kind="waiting" word={W.prOpened} />
              );
            },
            line: 2,
          },
          {
            id: 'open',
            header: '',
            cell: (r) => {
              const p = prs.get(r.repository_id);
              return p?.state === 'open' && p.url ? (
                <ExternalButton href={p.url}>{W.openOnGitHub}</ExternalButton>
              ) : null;
            },
            line: 2,
          },
        ];
        return (
          <Stack>
            <Message
              tone={
                forMachine.size +
                  meanwhile.size +
                  stay +
                  notSaved.length +
                  open.length +
                  issues.length >
                0
                  ? 'note'
                  : 'done'
              }
              action={
                forMachine.size + meanwhile.size > 0 ? (
                  <LinkButton to="/pool/runners">{W.openRunners}</LinkButton>
                ) : undefined
              }
            >
              {[
                W.doneOn(ids.length),
                ...(now > 0 ? [W.doneNow(now)] : []),
                ...(after > 0 ? [W.doneAfter(after, open.length)] : []),
                ...[...forMachine].map(([machine, n]) => W.doneWaitMachine(n, machine)),
                ...[...meanwhile.values()].map((x) =>
                  W.doneMeanwhile(x.n, x.machine, x.planned),
                ),
                ...(stay > 0 ? [W.doneStay(stay)] : []),
                ...notSaved.map((r) => W.doneNotSaved(short(r.full_name))),
                ...(spare.length > 0 ? [W.doneSpare(spare)] : []),
                ...(issues.length > 0
                  ? [
                      `${W.doneSentenceIssues(issues.length)} ${issues.map((x) => `${x.repo}: ${x.p.what}.`).join(' ')}`,
                    ]
                  : []),
              ].join(' ')}
            </Message>
            {withPr.length > 0 ? (
              <Pane title={W.prsTitle} count={withPr.length}>
                <Stack>
                  {open.length > 0 ? (
                    <>
                      <Text tone="muted">{W.mergeLead}</Text>
                      {mergeable.length > 0 ? (
                        <Cluster>
                          <Button
                            onPress={() =>
                              void merge.run(mergeable.map((r) => r.repository_id))
                            }
                            busy={merge.busy}
                            busyLabel={W.mergingThem}
                          >
                            {W.mergeThem}
                          </Button>
                        </Cluster>
                      ) : null}
                    </>
                  ) : null}
                  {merge.error ? <Message tone="problem">{merge.error}</Message> : null}
                  <Table
                    caption={W.prCaption}
                    columns={prCols}
                    rows={withPr}
                    rowKey={(r) => String(r.repository_id)}
                    fold="lines"
                  />
                </Stack>
              </Pane>
            ) : null}
            <FirstJob reviews={reviews} jobs={jobs} start={start} prsOpen={open.length} />
            <Pane title={W.whereTitle}>
              <JobsTable lines={lines} />
            </Pane>
            <NotTaken reviews={reviews} />
          </Stack>
        );
      }}
    </Load>
  );
}
