// LOOK368 (D90, D96; RES23 section 4 step 2), redesigned in LOOK370 (owner, 14 Dec: "extremely confusing"): the
// Review and the Done of Turn on the pool, for every repository at once. In one look:
//   1. Where the jobs run: one table of the jobs by system across the repositories (Linux: a fresh container per job,
//      sized per job; Windows and macOS: a persistent runner), one plain line each, no box per repository;
//   2. Your answers: only the needs that need a person, each already on the recommended answer (add the persistent runner
//      on the machine that fits; jobs no machine can take stay on GitHub-hosted, as today). One Apply does them all;
//      nothing is silent, every answer is on the page;
//   3. Not moved to the pool: jobs that name GitHub's own labels and jobs crsp cannot read, one line and one action.
// Done reads the same table again with what is true now (settings saved, the persistent runner online), one sentence that
// never says more than the table, and one next step.
// Shared parts only (Pane, Table, Status, ChoiceField, SelectField, StatusRows, Message); words from words.ts.
import {
  Button,
  ChoiceField,
  ExternalButton,
  LinkButton,
  Message,
  Pane,
  SelectField,
  Stack,
  Status,
  StatusRow,
  StatusRows,
  Table,
  Text,
  type Column,
  type StatusKind,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { errorText, unwrap, useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { Load } from '../common';
import { allRepositories, type Repository } from '../repositories/plans';
import { useRepoIssues } from '../crsp/setup/repositories/repoIssues';
import { modelGet, modelPost, modelPut, type PoolReview, type ReviewItem } from './api';
import { MODEL_WORDS as W, SIZE_SHORT, SYSTEM_WORD, type System } from './words';

const reviewPath = (id: number) => `/api/v1/repositories/${id}/pool-review`;

/** The answers the Review keeps; `hosted` is the LOOK370 third answer of a persistent runner to add. */
type Choices = PoolReview['choices'] & { hosted?: Record<string, boolean> };
type Answer = 'add' | 'hosted' | 'wait';
type Decision = Extract<ReviewItem, { kind: 'add_kept' | 'no_machine' | 'public_kept' | 'too_large' }>;

const short = (full: string) => full.split('/').pop() ?? full;

/** How many persistent runners the answers add: the wizard's primary says it (CORE-5). */
export const keptToAdd = (r: PoolReview): number =>
  r.items.filter((it) => it.kind === 'add_kept' && r.choices.ticked[it.id]).length;

function answerOf(it: Decision, c: Choices): Answer {
  if (it.kind === 'add_kept')
    return c.ticked[it.id] ? 'add' : c.hosted?.[it.id] ? 'hosted' : 'wait';
  return c.ticked[it.id] ? 'hosted' : 'wait';
}

function answerBody(it: Decision, a: Answer): Partial<Choices> {
  if (it.kind === 'add_kept')
    return { ticked: { [it.id]: a === 'add' }, hosted: { [it.id]: a === 'hosted' } };
  return { ticked: { [it.id]: a === 'hosted' } };
}

const isDecision = (it: ReviewItem): it is Decision =>
  it.kind === 'add_kept' ||
  it.kind === 'no_machine' ||
  it.kind === 'public_kept' ||
  it.kind === 'too_large';

/** One row of the table: a system's jobs of one repository and where they run. */
interface Line {
  key: string;
  system: string;
  repo: string;
  jobs: number;
  where: string;
  kind: StatusKind;
  word: string;
  /** Done: a persistent runner that is not online yet holds these jobs. */
  waitsFor?: { os: System; machine: string } | undefined;
  onPool: boolean;
}

const ORDER: Record<string, number> = { linux: 0, windows: 1, macos: 2 };

/** What the answers make of each need (Review), or what is true now (Done: `online` names the systems with a runner up). */
function linesOf(
  reviews: readonly PoolReview[],
  done?: { online: ReadonlySet<string>; saved: ReadonlySet<number> },
): Line[] {
  const out: (Line & { order: number })[] = [];
  for (const r of reviews) {
    for (const it of r.items) {
      if (it.kind === 'hosted_label' || it.kind === 'cant_tell') continue;
      const base = { key: `${r.repository_id}:${it.id}`, repo: short(r.full_name), jobs: it.jobs };
      const os: System = it.kind === 'linux' ? 'linux' : it.os;
      const hosted = { where: W.whereHosted, kind: 'info' as const, word: W.state.hosted, onPool: false };
      let l: Omit<Line, 'key' | 'repo' | 'jobs' | 'system'>;
      switch (it.kind) {
        case 'linux':
          l = it.machine
            ? {
                where: W.whereLinux(
                  it.machine.name,
                  it.sizes.map((s) => `${s.jobs} ${SIZE_SHORT[s.size]}`).join(', '),
                  it.up_to,
                ),
                kind: 'ok',
                word: W.state.ready,
                onPool: true,
              }
            : { where: W.whereLinuxNone, kind: 'waiting', word: W.state.waits, onPool: false };
          break;
        case 'kept_ready':
          l = { where: W.whereKept(it.machine), kind: 'ok', word: W.state.ready, onPool: true };
          break;
        case 'add_kept': {
          const a = answerOf(it, r.choices as Choices);
          const id = r.choices.machine[it.id] ?? it.machines[0]?.id ?? '';
          const name = it.machines.find((m) => m.id === id)?.name ?? '';
          l =
            a === 'add'
              ? {
                  where: W.whereKeptNew(name, it.size),
                  kind: 'running',
                  word: W.state.adds,
                  onPool: true,
                  waitsFor: { os, machine: name },
                }
              : a === 'hosted'
                ? hosted
                : { where: W.whereNoKept(os), kind: 'waiting', word: W.state.waits, onPool: false };
          break;
        }
        case 'no_machine':
        case 'public_kept':
        case 'too_large':
          l = (r.choices.ticked[it.id] ?? false)
            ? it.kind === 'too_large'
              ? { ...hosted, where: W.whereHostedSize(it.size) }
              : hosted
            : {
                where:
                  it.kind === 'no_machine'
                    ? W.whereNoMachine(os)
                    : it.kind === 'too_large'
                      ? W.whereTooLarge(it.size, it.largest)
                      : W.wherePublic,
                kind: 'waiting',
                word: W.state.waits,
                onPool: false,
              };
          break;
      }
      if (done && l.onPool) {
        // Done says only what is true now: the setting saved, and for a persistent runner, that it is online.
        if (!done.saved.has(r.repository_id))
          l = { ...l, kind: 'waiting', word: W.state.notSaved, onPool: false, waitsFor: undefined };
        else if (os !== 'linux' && !done.online.has(os))
          l = {
            ...l,
            where: l.waitsFor ? W.whereKept(l.waitsFor.machine) : l.where,
            kind: 'waiting',
            word: W.state.waitsRunner,
          };
        else l = { ...l, kind: 'ok', word: W.state.runs, waitsFor: undefined };
      } else if (done) l = { ...l, waitsFor: undefined };
      out.push({ ...base, ...l, system: SYSTEM_WORD[os], order: ORDER[os] ?? 9 });
    }
  }
  return out.sort((a, b) => a.order - b.order || a.repo.localeCompare(b.repo));
}

/** The one table of the jobs by system: the Review's and the Done's (one part, CORE-1). */
function JobsTable({ lines, caption }: { lines: readonly Line[]; caption: string }) {
  // One repository: its name is the page's already, so the column is left out (no repeat).
  const many = new Set(lines.map((l) => l.repo)).size > 1;
  const cols: Column<Line>[] = [
    { id: 'system', header: W.colSystem, cell: (l) => l.system, line: 1 },
    ...(many
      ? [{ id: 'repo', header: W.colRepository, cell: (l: Line) => l.repo, line: 1 as const }]
      : []),
    { id: 'jobs', header: W.colJobs, cell: (l) => l.jobs, line: 1, end: true },
    { id: 'where', header: W.colRunsOn, cell: (l) => l.where, wrap: true, line: 3, grow: 3 },
    {
      id: 'state',
      header: W.colState,
      cell: (l) => <Status kind={l.kind} word={l.word} />,
      line: 2,
    },
  ];
  return (
    <Table caption={caption} columns={cols} rows={lines} rowKey={(l) => l.key} fold="lines" />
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
              word={W.state.hosted}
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
}

/**
 * LOOK418 (F9, F14, F15, F16; D779, D798, D799): what else Turn on does, in plain words: the pull requests (one line each), the public
 * repositories (organization setting; forks stay on GitHub-hosted runners), the secrets (stay in GitHub; a line only for a repository
 * whose workflows read some), and the facts of the jobs that need a Mac, the Android SDK or KVM.
 */
function ReviewNotes({ reviews }: { reviews: readonly PoolReview[] }) {
  const prs = reviews.filter((r) => r.pull_request);
  const publics = reviews.filter((r) => r.visibility === 'public');
  const withSecrets = reviews.filter((r) => (r.secrets?.length ?? 0) > 0);
  const facts = reviews.filter((r) => (r.facts?.length ?? 0) > 0);
  return (
    <>
      {prs.length > 0 ? (
        <Pane title={W.prTitle} count={prs.length}>
          <Stack>
            <Text tone="muted">{W.prLead}</Text>
            <StatusRows label={W.prTitle}>
              {prs.map((r) => (
                <StatusRow
                  key={r.repository_id}
                  kind="info"
                  word={W.prTitle}
                  title={`${short(r.full_name)}: ${W.prLine(r.pull_request!.lines)}`}
                />
              ))}
            </StatusRows>
          </Stack>
        </Pane>
      ) : null}
      {publics.length > 0 ? (
        <Pane title={W.publicTitle} count={publics.length}>
          <Text>{W.publicOrg(publics.length)}</Text>
        </Pane>
      ) : null}
      {facts.length > 0 ? (
        <Pane title={W.factsTitle} count={facts.length}>
          <StatusRows label={W.factsTitle}>
            {facts.flatMap((r) =>
              (r.facts ?? []).map((f, i) => (
                <StatusRow
                  key={`${r.repository_id}:${i}`}
                  kind="info"
                  word={short(r.full_name)}
                  title={f}
                />
              )),
            )}
          </StatusRows>
        </Pane>
      ) : null}
      {withSecrets.length > 0 ? (
        <Pane title={W.secretsTitle} count={withSecrets.length}>
          <Stack gap="tight">
            {withSecrets.map((r) => (
              <Text key={r.repository_id}>{W.secretsLine(short(r.full_name), r.secrets ?? [])}</Text>
            ))}
          </Stack>
        </Pane>
      ) : null}
    </>
  );
}

const loadAll = (client: ReturnType<typeof useClient>, ids: readonly number[], signal: AbortSignal) =>
  Promise.all(ids.map((id) => modelGet<PoolReview>(client, reviewPath(id), signal)));

export function PoolOnReview({
  ids,
  onRead,
}: {
  ids: readonly number[];
  /** Every Review was read (and each time an answer changes): the wizard turns its Apply on and counts what it adds. */
  onRead: (reviews: readonly PoolReview[]) => void;
}) {
  const client = useClient();
  const { result, reload } = useLoad((signal) => loadAll(client, ids, signal), [ids.join(',')]);
  const [now, setNow] = useState<readonly PoolReview[] | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const loaded = result.state === 'ready' ? result.data : undefined;
  useEffect(() => {
    if (loaded) {
      setNow(loaded);
      onRead(loaded);
    }
  }, [loaded]);
  const answer = (repositoryId: number, body: Partial<Choices>) => {
    setError(undefined);
    void modelPut<PoolReview>(client, `${reviewPath(repositoryId)}/choices`, body)
      .then((r) => {
        const next = (now ?? loaded ?? []).map((x) => (x.repository_id === r.repository_id ? r : x));
        setNow(next);
        onRead(next);
      })
      .catch((e: unknown) => setError(errorText(e)));
  };

  return (
    <Load result={result} what="the workflow files" reload={reload}>
      {() => {
        const reviews = now ?? loaded ?? [];
        const decisions = reviews.flatMap((r) =>
          r.items.filter(isDecision).map((it) => ({ r, it })),
        );
        return (
          <Stack>
            <Pane title={W.whereTitle}>
              <Stack>
                <Text tone="muted">{W.whereLead}</Text>
                <JobsTable lines={linesOf(reviews)} caption={W.whereTitle} />
              </Stack>
            </Pane>
            <ReviewNotes reviews={reviews} />
            {decisions.length > 0 ? (
              <Pane title={W.answersTitle} count={decisions.length}>
                <Stack>
                  {decisions.map(({ r, it }) => {
                    const c = r.choices as Choices;
                    const a = answerOf(it, c);
                    const machineId =
                      it.kind === 'add_kept' ? (c.machine[it.id] ?? it.machines[0]?.id ?? '') : '';
                    const choices =
                      it.kind === 'add_kept'
                        ? [
                            { value: 'add', label: W.answerAdd },
                            { value: 'hosted', label: W.answerHosted },
                            { value: 'wait', label: W.answerWait },
                          ]
                        : [
                            { value: 'hosted', label: W.answerHosted },
                            { value: 'wait', label: W.answerWait },
                          ];
                    const help =
                      it.kind === 'add_kept'
                        ? W.answerKept(
                            it.os,
                            it.machines.length === 1 ? it.machines[0]?.name : undefined,
                          )
                        : it.kind === 'no_machine'
                          ? W.answerNoMachine(it.os)
                          : it.kind === 'too_large'
                            ? W.answerTooLarge(it.size)
                            : W.answerPublic;
                    // D648: no machine runs the system: Add a machine for it. D649: too large: Open Machines.
                    const way =
                      it.kind === 'no_machine' ? (
                        <LinkButton to={`/pool/machines/add?os=${it.os}`}>{W.addMachine}</LinkButton>
                      ) : it.kind === 'too_large' ? (
                        <LinkButton to="/pool/machines">{W.openMachines}</LinkButton>
                      ) : null;
                    return (
                      <Stack key={`${r.repository_id}:${it.id}`} gap="tight">
                        <ChoiceField
                          label={
                            it.kind === 'too_large'
                              ? W.answerLabelSize(it.os, it.size, short(r.full_name), it.jobs)
                              : W.answerLabel(it.os, short(r.full_name), it.jobs)
                          }
                          help={help}
                          value={a}
                          choices={choices}
                          onChange={(v) => answer(r.repository_id, answerBody(it, v as Answer))}
                        />
                        {way}
                        {it.kind === 'add_kept' && a === 'add' && it.machines.length > 1 ? (
                          <SelectField
                            label={W.machineName}
                            value={machineId}
                            choices={it.machines.map((m) => ({ value: m.id, label: m.name }))}
                            onChange={(v) => answer(r.repository_id, { machine: { [it.id]: v } })}
                          />
                        ) : null}
                      </Stack>
                    );
                  })}
                </Stack>
              </Pane>
            ) : null}
            <NotTaken reviews={reviews} />
            {error ? <Message tone="problem">{`Could not save. ${error}`}</Message> : null}
          </Stack>
        );
      }}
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
        ids.map(async (id) => [id, await modelGet<SwitchPr>(client, `/api/v1/repositories/${id}/switch-pr`, signal)] as const),
      ),
    [ids.join(',')],
    [tick],
  );
  const prs = result.state === 'ready' ? new Map(result.data) : new Map<number, SwitchPr>();
  const anyOpen = [...prs.values()].some((p) => p.state === 'open');
  useEffect(() => {
    if (!anyOpen) return;
    const t = setInterval(() => setTick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, [anyOpen]);
  return prs;
}

/** LOOK418 (F8, D800): "Run a test job now": one small job per repository, shown live: queued, running on a machine, passed. */
function FirstJob({ reviews }: { reviews: readonly PoolReview[] }) {
  const client = useClient();
  const ids = reviews.map((r) => r.repository_id);
  const [jobs, setJobs] = useState<readonly TestJob[]>([]);
  const start = useCommand(async () => {
    const r = await modelPost<{ items: TestJob[] }>(client, '/api/v1/test-jobs', { repository_ids: ids });
    setJobs(r.items);
  });
  const active = jobs.some((j) => j.state !== 'passed');
  useEffect(() => {
    if (jobs.length === 0 || !active) return;
    const t = setInterval(() => {
      void modelGet<{ items: TestJob[] }>(client, `/api/v1/test-jobs?repository_ids=${ids.join(',')}`).then((r) =>
        setJobs(r.items),
      );
    }, 1000);
    return () => clearInterval(t);
  }, [jobs.length, active]);
  const name = (id: number) => short(reviews.find((r) => r.repository_id === id)?.full_name ?? '');
  const cols: Column<TestJob>[] = [
    { id: 'repo', header: W.colRepository, cell: (j) => name(j.repository_id), line: 1 },
    {
      id: 'state',
      header: W.colState,
      cell: (j) => (
        <Status
          kind={j.state === 'passed' ? 'ok' : j.state === 'running' ? 'running' : 'waiting'}
          word={j.state === 'passed' ? W.jobPassed : j.state === 'running' ? W.jobRunning : W.jobQueued}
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
        <LinkButton to={`/repositories?q=${encodeURIComponent(name(j.repository_id))}`}>{W.openInPool}</LinkButton>
      ),
      line: 2,
    },
  ];
  return (
    <Pane title={W.firstJobTitle}>
      <Stack>
        <Text tone="muted">{W.firstJobLead}</Text>
        {jobs.length === 0 ? (
          <Button onPress={() => void start.run()} busy={start.busy} busyLabel={W.runningTestJob}>
            {W.runTestJob}
          </Button>
        ) : (
          <Table caption={W.firstJobTitle} columns={cols} rows={jobs} rowKey={(j) => String(j.job_id)} fold="lines" />
        )}
        {start.error ? <Message tone="problem">{start.error}</Message> : null}
      </Stack>
    </Pane>
  );
}

/** Done of Turn on: the same table read again with what is true now, one sentence, the pull requests, and the first job. */
export function PoolOnDone({ ids }: { ids: readonly number[] }) {
  const client = useClient();
  const prs = usePrs(ids);
  const { issuesOf } = useRepoIssues();
  const { result, reload } = useLoad(
    async (signal) => {
      const [reviews, repos, runners] = await Promise.all([
        loadAll(client, ids, signal),
        allRepositories(client, {}, signal),
        unwrap(client.GET('/api/v1/runners')),
      ]);
      return { reviews, repos: repos.items, runners: runners.items };
    },
    [ids.join(',')],
  );
  return (
    <Load result={result} what="where the jobs run" reload={reload}>
      {({ reviews, repos, runners }) => {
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
            .map((x) => String(x.os ?? '').toLowerCase()),
        );
        const lines = linesOf(reviews, { online, saved });
        const onPool = lines.filter((l) => l.word === W.state.runs).reduce((a, l) => a + l.jobs, 0);
        const forRunner = lines.filter((l) => l.word === W.state.waitsRunner && l.waitsFor);
        const waitNone = lines.filter((l) => l.word === W.state.waits).reduce((a, l) => a + l.jobs, 0);
        const notSaved = reviews.filter((r) => !saved.has(r.repository_id));
        const withPr = reviews.filter((r) => r.pull_request);
        const open = withPr.filter((r) => prs.get(r.repository_id)?.state === 'open');
        // One sentence from the sources of the repository pages: the issues of Doctor count, the pull request state counts.
        const issues = reviews.flatMap((r) => issuesOf(r.full_name).map((p) => ({ repo: short(r.full_name), p })));
        const prCols: Column<PoolReview>[] = [
          { id: 'repo', header: W.colRepository, cell: (r) => short(r.full_name), line: 1 },
          {
            id: 'pr',
            header: W.colPullRequest,
            cell: (r) => {
              const p = prs.get(r.repository_id);
              return p && p.state !== 'none' ? `#${p.number}: ${W.prLine(r.pull_request!.lines)}` : W.prLine(r.pull_request!.lines);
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
              return p?.state === 'open' && p.url ? <ExternalButton href={p.url}>Open on GitHub</ExternalButton> : null;
            },
            line: 2,
          },
        ];
        return (
          <Stack>
            <Message
              tone={forRunner.length + waitNone + notSaved.length + open.length + issues.length > 0 ? 'note' : 'done'}
              action={
                forRunner.length > 0 ? <LinkButton to="/pool/runners">{W.openRunners}</LinkButton> : undefined
              }
            >
              {[
                W.doneOn(ids.length, onPool),
                ...(open.length > 0
                  ? [`${open.length === 1 ? '1 pull request is' : `${open.length} pull requests are`} open: merge ${open.length === 1 ? 'it' : 'them'} on GitHub.`]
                  : []),
                ...forRunner.map((l) =>
                  W.doneWaitRunner(l.jobs, l.waitsFor!.os, l.waitsFor!.machine),
                ),
                ...(waitNone > 0 ? [W.doneWaitNone(waitNone)] : []),
                ...notSaved.map((r) => W.doneNotSaved(short(r.full_name))),
                ...(issues.length > 0
                  ? [`${W.doneSentenceIssues(issues.length)} ${issues.map((x) => `${x.repo}: ${x.p.what}.`).join(' ')}`]
                  : []),
              ].join(' ')}
            </Message>
            <Pane title={W.whereTitle}>
              <JobsTable lines={lines} caption={W.whereTitle} />
            </Pane>
            {withPr.length > 0 ? (
              <Pane title={W.prsTitle} count={withPr.length}>
                <Table caption={W.prsTitle} columns={prCols} rows={withPr} rowKey={(r) => String(r.repository_id)} fold="lines" />
              </Pane>
            ) : null}
            <NotTaken reviews={reviews} />
            <FirstJob reviews={reviews} />
          </Stack>
        );
      }}
    </Load>
  );
}
