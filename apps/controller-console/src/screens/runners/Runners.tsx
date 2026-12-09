// Runners (web-console 4.5, R5.23): live list with isolation named (UX-61), delete, replace a runner that is
// not managed.
import {
  Button,
  Empty,
  FilterBar,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  Stack,
  Status,
  Table,
  Tag,
  TextLink,
  formatDuration,
  type SummaryItem,
  useNow,
  type Column,
  type StatusKind,
  ActionBar,
  formatTime,
  type RowPress,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Ask, Load } from '../common';
import { needsYes } from '../repositories/plans';
import { OS_WORD, engineCause, oneStop } from './kinds';
import { useMachines } from '../../api/machines';
import { MachineLink, RUNNER_ADD_PATH, runnerPath } from '../crsp/common/links';
import { RUNNERS_ISSUES_PATH, RUNNERS_PATH } from '../crsp/common/paths';
import { PageTabs, issuesLabel, usePageTab, type PageTab } from '../crsp/common/pageTabs';
import { WORDS } from '../crsp/common/words';
import { RUNNER_WORDS as W } from '../crsp/setup/runners/words';
import { uncleanText } from './RunnerPage';
import { RunnersByMachine } from './RunnersByMachine';
import { isProblem } from '../doctor/areas';
import { ProblemLeftovers, useProblemActions } from '../doctor/ElementProblems';
import type { Finding } from '../doctor/fixClient';
import { ProblemTable } from '../doctor/ProblemTable';

type Runner = Schemas['Runner'];

/** LOOK71: the type tag is the isolation word alone; the long UX-61 text is the hover text. */
export function typeTag(r: Pick<Runner, 'isolation'>): string {
  return r.isolation;
}

/** UX-61: every runner names its isolation; a persistent runner also says its state is kept between jobs. */
export function isolationText(r: Pick<Runner, 'isolation' | 'keeps_state'>): string {
  return r.isolation === 'persistent' || r.keeps_state
    ? `${r.isolation}, state kept between jobs`
    : r.isolation;
}

export function runnerStatus(r: Runner): { kind: StatusKind; word: string } {
  // A runner whose clean-up failed takes no new job, whatever else it is (runners R5.90).
  if (r.unclean_reason) return { kind: 'waiting', word: 'not clean' };
  switch (r.state) {
    case 'idle':
      return { kind: 'ok', word: 'idle' };
    case 'busy':
      return { kind: 'running', word: 'busy' };
    case 'failed':
      return { kind: 'failed', word: 'failed' };
    case 'offline':
      return { kind: 'failed', word: 'offline' };
    case 'not_registered':
      return { kind: 'failed', word: 'not registered' };
    case 'stopped':
      return { kind: 'failed', word: 'stopped' };
    case 'unknown':
      return { kind: 'waiting', word: 'unknown' };
    case 'paused':
      // Paused: it keeps its registration and takes no new job (CRSP712).
      return { kind: 'off', word: 'paused' };
    case 'draining':
      // A remove waits for the running job: the row says so until the runner goes (CRSP712).
      return { kind: 'waiting', word: 'finishing jobs' };
    case 'removing':
      return { kind: 'waiting', word: 'removing' };
    default:
      return { kind: 'waiting', word: r.state };
  }
}

/** RES7: the running job's repository and name, and how long it has run; "none" for a runner with no job. */
export function currentJobText(r: Runner, now: number): string {
  const j = r.current_job;
  if (!j) return 'none';
  const text = `${j.repository} ${j.job_name}`;
  if (!j.started_at) return text;
  const seconds = Math.max(0, (now - Date.parse(j.started_at)) / 1000);
  return `${text}, running ${formatDuration(seconds)}`;
}

/** RES7: how many runners are idle and busy, at a glance. */
export function stateCounts(items: readonly Runner[]): {
  idle: number;
  busy: number;
  paused: number;
  other: number;
} {
  const idle = items.filter((r) => r.state === 'idle').length;
  const busy = items.filter((r) => r.state === 'busy').length;
  const paused = items.filter((r) => r.state === 'paused').length;
  return { idle, busy, paused, other: items.length - idle - busy - paused };
}

/** CRSP298: the pool above the list as one summary line, "1 machine · 5 runners — 4 idle · 0 busy · 1 not ready" (UX-86). */
export function runnerSummary(items: readonly Runner[]): {
  total: SummaryItem[];
  states: SummaryItem[];
} {
  const machines = new Set(items.map((r) => r.machine_id)).size;
  const c = stateCounts(items);
  return {
    total: [
      { count: machines, word: 'machine', plural: 'machines' },
      { count: items.length, word: 'runner', plural: 'runners' },
    ],
    states: [
      { count: c.idle, word: 'idle' },
      { count: c.busy, word: 'busy' },
      ...(c.paused > 0 ? [{ count: c.paused, word: 'paused' }] : []),
      { count: c.other, word: 'not ready', tone: 'warning' },
    ],
  };
}

/** D32: the runners of each machine together, machines in name order. */
export function groupByMachine<T extends Pick<Runner, 'machine_id' | 'machine_name'>>(
  rows: readonly T[],
): { id: string; name: string; rows: T[] }[] {
  const by = new Map<string, { id: string; name: string; rows: T[] }>();
  for (const r of rows) {
    const g = by.get(r.machine_id) ?? {
      id: r.machine_id,
      name: r.machine_name,
      rows: [],
    };
    g.rows.push(r);
    by.set(r.machine_id, g);
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Paused: Resume undoes it. Only a managed persistent runner can be paused (CRSP712). */
export function canPause(r: Runner): boolean {
  return (
    r.managed && r.kind === 'persistent' && (r.state === 'idle' || r.state === 'busy')
  );
}

export function canResume(r: Runner): boolean {
  return r.state === 'paused';
}

/** A runner that is already going (finishing its job, or being removed) is not removed again. */
export function canRemove(r: Runner): boolean {
  return r.state !== 'draining' && r.state !== 'removing';
}

/** The banner names the press each failed row really offers: Register again where the registration can be made
 * again, else Remove (CRSP665, CRSP712). `again` is how many of the `n` failed rows offer Register again. */
export function failedWords(n: number, again = 0): string {
  const head = `${n} ${n === 1 ? 'runner' : 'runners'} failed. The State column says why.`;
  if (again > 0 && again === n)
    return `${head} Press Register again on its row, or press Remove on it, then add runners again.`;
  if (again > 0)
    return `${head} Press Register again on a row that offers it. Press Remove on any other one, then add runners again.`;
  return `${head} Press Remove on a row, then add runners again.`;
}

const LEAVING_POLL_MS = 3000;
const FILTER_IDS = ['machine', 'state'] as const;

/** CRSP767: the state chips of the list (prototype `RUNNER_STATE`): busy, idle, finishing, offline. */
export const STATE_CHIPS = ['busy', 'idle', 'finishing', 'offline'] as const;
type StateChip = (typeof STATE_CHIPS)[number];

/** The chip a runner belongs to; a paused, removing or unclean runner is in none (Every state shows it). */
export function stateChipOf(r: Runner): StateChip | undefined {
  if (r.unclean_reason) return undefined;
  switch (r.state) {
    case 'busy':
      return 'busy';
    case 'idle':
      return 'idle';
    case 'draining':
      return 'finishing';
    case 'offline':
    case 'failed':
    case 'not_registered':
    case 'stopped':
    case 'unknown':
      return 'offline';
    default:
      return undefined;
  }
}

/** CRSP767: a runner with a setup problem (the Issues tab): not clean, failed, offline, not registered, stopped or not
 * managed by the pool. A paused or finishing runner is on purpose, not a problem. */
export function hasIssue(r: Runner): boolean {
  if (!r.managed || r.unclean_reason) return true;
  return (
    r.state === 'failed' ||
    r.state === 'offline' ||
    r.state === 'not_registered' ||
    r.state === 'stopped'
  );
}

/** The word of an issue row: the runner's state word, or "not managed". */
export function issueWord(r: Runner): { kind: StatusKind; word: string } {
  if (!r.managed && !r.unclean_reason && r.state !== 'failed')
    return { kind: 'waiting', word: 'not managed' };
  return runnerStatus(r);
}

/** One count on the title line: "20 runners", "7 busy". */
function fact(
  count: number,
  word: string,
  plural?: string,
  tone?: SummaryItem['tone'],
): SummaryItem {
  return { count, word, ...(plural ? { plural } : {}), ...(tone ? { tone } : {}) };
}

const tabsOf = (issues: number): PageTab[] => [
  { id: 'list', label: 'List', to: RUNNERS_PATH },
  {
    id: 'issues',
    label: issuesLabel(issues),
    to: RUNNERS_ISSUES_PATH,
    tone: issues > 0 ? 'problem' : undefined,
  },
];

/** CRSP763 (D410, prototype `pool11.RunnersScreen` Issues tab): the Doctor's problems about a runner, drawn by the
 * Doctor's one problem table, so a fix here is the Doctor's fix. */
const isRunnerFinding = (f: Finding): boolean =>
  isProblem(f) && f.subject.kind === 'runner';

function RunnerFindings({
  findings,
  reload,
}: {
  findings: readonly Finding[];
  reload: () => void;
}) {
  const act = useProblemActions(findings, reload);
  if (findings.length === 0) return null;
  return (
    <>
      <ProblemTable findings={findings} caption={W.issuesTitle} act={act} />
      <ProblemLeftovers act={act} findings={findings} />
    </>
  );
}

export function RunnersList() {
  const client = useClient();
  const dv = useVersion('doctor');
  const doctor = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, dv],
  );
  const runnerFindings =
    doctor.result.state === 'ready'
      ? doctor.result.data.items.filter(isRunnerFinding)
      : [];
  const navigate = useNavigate();
  const session = useSession();
  const now = useNow();
  const v = useVersion('runners');
  const tab = usePageTab(tabsOf(0));
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { signal })),
    [],
    [v],
  );
  // A runner on its way out (draining, removing) is read again every few seconds, so the row goes
  // without a reload even when the live stream is quiet (OPS19).
  const leaving =
    result.state === 'ready' &&
    result.data.items.some((r) => r.state === 'draining' || r.state === 'removing');
  useEffect(() => {
    if (!leaving) return;
    const t = setInterval(reload, LEAVING_POLL_MS);
    return () => clearInterval(t);
  }, [leaving, reload]);
  // A Clean up now waits for the agent; the row is read again until the result is in (CRSP717).
  const cleaningNow =
    result.state === 'ready' && result.data.items.some((r) => r.cleanup_pending);
  useEffect(() => {
    if (!cleaningNow) return;
    const t = setInterval(reload, LEAVING_POLL_MS);
    return () => clearInterval(t);
  }, [cleaningNow, reload]);
  const machines = useMachines().result;
  const machineList = machines.state === 'ready' ? machines.data.items : [];
  // Jobs today: the last 24 hours of each machine's runners, one read per machine (the runner list has no count).
  const machineKey = machineList.map((m) => m.id).join(',');
  const { result: stats } = useLoad(
    async (signal) => {
      const by = new Map<string, number>();
      await Promise.all(
        machineList.map(async (m) => {
          try {
            const s = await unwrap(
              client.GET('/api/v1/machines/{machineId}/job-stats', {
                params: { path: { machineId: m.id }, query: { window: '24h' } },
                signal,
              }),
            );
            for (const e of s.runners) by.set(e.runner_id, e.stats.counts.total);
          } catch {
            // A machine whose numbers do not come leaves "no data" on its runners.
          }
        }),
      );
      return by;
    },
    [machineKey],
    [v],
  );
  const todayOf = (id: string): number | undefined =>
    stats.state === 'ready' ? stats.data.get(id) : undefined;
  // The filters start from the address (`?machine=`), then live in the page: the bar clears several at once, which the
  // address setter of the router does not do in one press.
  const [address] = useSearchParams();
  const [fv, setFvState] = useState<Record<string, string>>(() =>
    Object.fromEntries(FILTER_IDS.map((id) => [id, address.get(id) ?? ''])),
  );
  const setFv = (id: string, value: string) =>
    setFvState((old) => ({ ...old, [id]: value }));
  const machineId = fv.machine ?? '';
  const stateChip = fv.state ?? '';
  // The runners the open Remove question is about (CRSP712).
  const [removeIds, setRemoveIds] = useState<string[]>([]);
  const admin = session.can('admin');
  const why = session.whyNot('admin');

  const del = useQuestion(
    async () => {
      for (const id of removeIds) {
        try {
          await unwrap(
            client.DELETE('/api/v1/runners/{runnerId}', {
              params: { path: { runnerId: id }, query: { confirm: true } },
            }),
          );
        } catch (e) {
          // A runner that is already gone is what the person asked for: not a problem (OPS19).
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
    },
    () => {
      setRemoveIds([]);
      reload();
    },
  );

  const [replacing, setReplacing] = useState<Runner | undefined>(undefined);
  const replace = useQuestion(
    async () => {
      if (!replacing) return;
      const plan = await unwrap(
        client.POST('/api/v1/runners/{runnerId}/replace', {
          params: { path: { runnerId: replacing.id } },
        }),
      );
      await unwrap(
        client.POST('/api/v1/runner-plans/{planId}/apply', {
          params: { path: { planId: plan.id } },
          body: { approved_steps: needsYes(plan) },
        }),
      );
    },
    () => {
      setReplacing(undefined);
      reload();
    },
  );

  // The yes path for an offline runner whose machine cannot remove it (github-integration R5.33).
  const [cleaning, setCleaning] = useState<Runner | undefined>(undefined);
  const cleanup = useQuestion(
    async () => {
      if (!cleaning) return;
      await unwrap(
        client.DELETE('/api/v1/runners/{runnerId}/registration', {
          params: { path: { runnerId: cleaning.id }, query: { confirm: true } },
        }),
      );
    },
    () => {
      setCleaning(undefined);
      reload();
    },
  );

  // runners R5.141: Register again, for a runner whose registration the other side deleted.
  const [againId, setAgainId] = useState<string | undefined>(undefined);
  const again = useCommand(async (id: string) => {
    setAgainId(id);
    try {
      await unwrap(
        client.POST('/api/v1/runners/{runnerId}/reregister', {
          params: { path: { runnerId: id } },
        }),
      );
      reload();
    } finally {
      setAgainId(undefined);
    }
  });

  // runners R5.91, CRSP717: Clean up now, for a runner the clean-up of its last job left unclean.
  const [cleanId, setCleanId] = useState<string | undefined>(undefined);
  const cleanNow = useCommand(async (id: string) => {
    setCleanId(id);
    try {
      await unwrap(
        client.POST('/api/v1/runners/{runnerId}/cleanup', {
          params: { path: { runnerId: id } },
        }),
      );
      reload();
    } finally {
      setCleanId(undefined);
    }
  });

  // runners R5.157: Start, for a runner whose service is stopped.
  const [startId, setStartId] = useState<string | undefined>(undefined);
  const start = useCommand(async (id: string) => {
    setStartId(id);
    try {
      await unwrap(
        client.POST('/api/v1/runners/{runnerId}/start', {
          params: { path: { runnerId: id } },
        }),
      );
      reload();
    } finally {
      setStartId(undefined);
    }
  });

  // CRSP767 (prototype `runnerColumns`): the list is Status, Runner, Machine, Type, System, Size, Running, CPU, Memory,
  // Jobs today. No press sits on a list row; the fixes sit on the rows of the Issues tab, the rest on the runner page.
  const listColumns: Column<Runner>[] = [
    {
      id: 'state',
      header: 'Status',
      cell: (r) => {
        const st = runnerStatus(r);
        return <Status kind={st.kind} word={st.word} />;
      },
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'name',
      header: 'Runner',
      grow: 2,
      cell: (r) => <TextLink to={runnerPath(r.id)}>{r.name}</TextLink>,
      // A long name is cut in the phone row; the hover text reads it whole (UX-72).
      title: (r) => r.name,
      sort: (r) => r.name,
      line: 1,
    },
    {
      id: 'machine',
      header: 'Machine',
      grow: 1,
      cell: (r) => <MachineLink id={r.machine_id} name={r.machine_name} />,
      sort: (r) => r.machine_name,
      line: 2,
    },
    {
      id: 'iso',
      header: 'Type',
      // UX-61: the tag is the isolation word; the long text (a persistent runner keeps its state) is the hover text.
      cell: (r) => (
        <span title={isolationText(r)}>
          <Tag>{typeTag(r)}</Tag>
        </span>
      ),
      sort: (r) => r.isolation,
      secondary: true,
    },
    {
      id: 'system',
      header: 'System',
      cell: (r) => <Tag>{OS_WORD[r.os]}</Tag>,
      sort: (r) => r.os,
      secondary: true,
    },
    {
      id: 'size',
      header: 'Size',
      cell: (r) => (r.size_class ? <Tag>{r.size_class}</Tag> : 'not set'),
      sort: (r) => r.size_class ?? '',
      secondary: true,
    },
    {
      id: 'job',
      header: 'Running',
      grow: 2,
      cell: (r) => (r.current_job ? currentJobText(r, now) : W.nothing),
      line: 2,
    },
    // The runner list carries no CPU or memory of a runner (API gap): the cell says so, as the prototype does.
    { id: 'cpu', header: 'CPU', cell: () => W.noData, secondary: true },
    { id: 'mem', header: 'Memory', cell: () => W.noData, secondary: true },
    {
      id: 'today',
      header: 'Jobs today',
      cell: (r) => String(todayOf(r.id) ?? W.noData),
      sort: (r) => todayOf(r.id) ?? -1,
      secondary: true,
    },
  ];

  // The Issues tab (prototype `ProblemsPane`): one row per runner with a setup problem, its fix on the row, the full
  // error under the row. UX-72 (4): one press per row, with the word of the work it does. A runner whose registration
  // was deleted registers again; one whose service stopped starts; one left unclean is cleaned up; a failed one is
  // removed; an offline one has its registration deleted; one the pool does not manage is replaced.
  const issueColumns: Column<Runner>[] = [
    {
      id: 'what',
      header: 'Problem',
      grow: 4,
      cell: (r) => {
        const st = issueWord(r);
        const cause = engineCause(r, machineList);
        return (
          <span id={`problem-${r.id}`}>
            <Status kind={st.kind} word={st.word} iconOnly />{' '}
            <TextLink to={runnerPath(r.id)}>{r.name}</TextLink> on{' '}
            <MachineLink id={r.machine_id} name={r.machine_name} />, {st.word}
            {cause ? (
              <>
                . {cause.words} <TextLink to={cause.to}>Fix the engine</TextLink>
              </>
            ) : null}
          </span>
        );
      },
      long: (r) => {
        const full = r.unclean_reason
          ? uncleanText(r.unclean_reason)
          : (r.reason ?? (r.state === 'failed' ? r.failed_reason : null));
        return full ? { full: oneStop(full) } : null;
      },
      title: (r) => `${r.name} on ${r.machine_name}`,
      sort: (r) => issueWord(r).word,
      line: 1,
    },
  ];
  const rowPress = (r: Runner): RowPress | null => {
    if (!r.managed) {
      return {
        label: 'Replace',
        onPress: () => {
          replace.cancel();
          setReplacing(r);
          replace.ask(
            [
              `Runner ${r.name} is replaced by one this pool manages.`,
              `The old runner is removed after the new one is ready.`,
            ],
            r.current_job
              ? [`${r.current_job.repository} ${r.current_job.job_name}`]
              : [],
          );
        },
        disabled: !admin,
        reason: why,
      };
    }
    if (r.can_reregister)
      return {
        label: 'Register again',
        onPress: () => void again.run(r.id),
        busy: again.busy && againId === r.id,
        busyLabel: 'Registering',
        disabled: !admin || again.busy,
        reason: why,
      };
    if (r.can_start)
      return {
        label: 'Start',
        onPress: () => void start.run(r.id),
        busy: start.busy && startId === r.id,
        busyLabel: 'Starting',
        disabled: !admin || start.busy,
        reason: why,
      };
    if (r.can_cleanup || r.cleanup_pending)
      return {
        label: 'Clean up now',
        onPress: () => void cleanNow.run(r.id),
        busy: (cleanNow.busy && cleanId === r.id) || r.cleanup_pending === true,
        busyLabel: 'Cleaning up',
        disabled: !admin || cleanNow.busy,
        reason: why,
      };
    if (r.state === 'failed')
      return {
        label: 'Remove',
        kind: 'danger',
        onPress: () => {
          setRemoveIds([r.id]);
          del.ask([`Runner ${r.name}`], []);
        },
        disabled: !admin,
        reason: why,
      };
    if (r.state === 'offline')
      return {
        label: 'Delete registration',
        onPress: () => {
          cleanup.cancel();
          setCleaning(r);
          cleanup.ask(
            [
              `The registration of offline runner ${r.name} on GitHub.`,
              `Its record here, and its folder if its machine answers.`,
            ],
            [],
          );
        },
        disabled: !admin,
        reason: why,
      };
    return null;
  };

  return (
    <Page>
      {result.state === 'ready' ? null : <PageHeader title={W.listTitle} />}
      <Load result={result} what="runners" reload={reload}>
        {(data) => {
          const c = stateCounts(data.items);
          const notTaking = c.paused + c.other;
          const issues = data.items.filter(hasIssue);
          // A runner the Doctor names is one issue, not two: its controller row is left out of the second table.
          const named = new Set(runnerFindings.map((f) => f.subject.name));
          const own = issues.filter((r) => !named.has(r.name));
          const tabs = tabsOf(own.length + runnerFindings.length);
          const shown = data.items.filter(
            (r) =>
              (!machineId || r.machine_id === machineId) &&
              (!stateChip || stateChipOf(r) === stateChip),
          );
          return (
            <Stack>
              <PageHeader
                title={W.listTitle}
                facts={[
                  fact(data.items.length, 'runner', 'runners'),
                  fact(c.busy, 'busy'),
                  fact(c.idle, 'idle'),
                  ...(notTaking > 0
                    ? [fact(notTaking, 'not taking jobs', undefined, 'warning')]
                    : []),
                ]}
                live={{
                  at: formatTime(now),
                  text: `Live. State and load update as the runners report (${formatTime(now)}).`,
                }}
              />
              <PageTabs label={W.tabs} tabs={tabs} />
              {again.error ? (
                <Message tone="problem">{`Could not register again. ${again.error}`}</Message>
              ) : null}
              {start.error ? (
                <Message tone="problem">{`Could not start. ${start.error}`}</Message>
              ) : null}
              {cleanNow.error ? (
                <Message tone="problem">{`Could not clean up. ${cleanNow.error}`}</Message>
              ) : null}
              {tab === 'issues' ? (
                <Pane
                  title={W.issuesTitle}
                  count={own.length + runnerFindings.length}
                  tone={own.length + runnerFindings.length > 0 ? 'problem' : undefined}
                >
                  <RunnerFindings findings={runnerFindings} reload={doctor.reload} />
                  {own.length + runnerFindings.length === 0 ? (
                    <Message tone="note">{W.issuesEmpty}</Message>
                  ) : own.length === 0 ? null : (
                    <Table
                      caption={W.issuesTitle}
                      columns={issueColumns}
                      rows={own}
                      rowKey={(r) => r.id}
                      expandLabel="Full error"
                      rowLabel={(r) => `${r.name} on ${r.machine_name}`}
                      fold="lines"
                      action={{
                        label: 'Fix',
                        wide: true,
                        name: (r) => r.name,
                        press: rowPress,
                      }}
                    />
                  )}
                </Pane>
              ) : data.items.length === 0 ? (
                <Pane title={W.allRunners} count={0}>
                  <Empty title="No runners yet. Use Add runners at the top to start." />
                </Pane>
              ) : (
                <>
                  <FilterBar
                    label={W.allRunners}
                    filters={[
                      {
                        id: 'state',
                        label: 'State',
                        kind: 'chips',
                        allLabel: 'Every state',
                        value: stateChip,
                        options: STATE_CHIPS.map((w) => ({ value: w, label: w })),
                      },
                      {
                        id: 'machine',
                        label: 'Machine',
                        allLabel: 'Every machine',
                        value: machineId,
                        options: machineList.map((m) => ({ value: m.id, label: m.name })),
                      },
                    ]}
                    onChange={setFv}
                    count={`${shown.length} ${shown.length === 1 ? 'runner' : 'runners'}`}
                  />
                  <Pane title={W.allRunners} count={shown.length}>
                    {shown.length === 0 ? (
                      <Message tone="note">
                        {data.items.length} runners are hidden by the filters. Choose
                        Every state or Every machine to see all.
                      </Message>
                    ) : (
                      <Table
                        caption="Every runner of the pool"
                        columns={listColumns}
                        rows={shown}
                        rowKey={(r) => r.id}
                        rowLabel={(r) => `${r.name} on ${r.machine_name}`}
                        fold="lines"
                      />
                    )}
                  </Pane>
                </>
              )}
              {tab === 'list' && data.items.length > 0 && machineList.length > 0 ? (
                <MoreSection title={WORDS.more}>
                  <RunnersByMachine machines={machineList} runners={data.items} />
                </MoreSection>
              ) : null}
            </Stack>
          );
        }}
      </Load>
      <Ask
        title="Remove these runners?"
        intro="A runner with a job running finishes the job first. Its row says finishing jobs, then removing, until it is gone. A runner that is not working goes at once."
        action="Remove"
        busyLabel="Removing"
        q={del.question}
        busy={del.busy}
        error={del.error}
        onCancel={() => {
          del.cancel();
          setRemoveIds([]);
        }}
        onConfirm={() => void del.confirm()}
      />
      <Ask
        title={`Replace ${replacing?.name ?? 'the runner'}?`}
        action="Replace"
        busyLabel="Replacing"
        q={replace.question}
        busy={replace.busy}
        error={replace.error}
        onCancel={() => {
          replace.cancel();
          setReplacing(undefined);
        }}
        onConfirm={() => void replace.confirm()}
      />
      <Ask
        title={`Delete ${cleaning?.name ?? 'the runner'}?`}
        action="Delete registration"
        busyLabel="Deleting"
        q={cleanup.question}
        busy={cleanup.busy}
        error={cleanup.error}
        onCancel={() => {
          cleanup.cancel();
          setCleaning(undefined);
        }}
        onConfirm={() => void cleanup.confirm()}
      />
      {/* UX-4: Add runners belongs to the list; the Issues tab has its fixes on the rows, and Open Doctor is its one primary. */}
      {tab === 'issues' && result.state === 'ready' ? (
        <ActionBar
          label="Issues"
          primary={
            <Button kind="primary" onPress={() => void navigate('/doctor')}>
              Open Doctor
            </Button>
          }
        />
      ) : null}
      {tab === 'list' ? (
        <ActionBar
          primary={
            <Button
              kind="primary"
              disabled={!admin}
              reason={admin ? undefined : why}
              onPress={() => void navigate(RUNNER_ADD_PATH)}
            >
              Add runners
            </Button>
          }
        />
      ) : null}
    </Page>
  );
}
