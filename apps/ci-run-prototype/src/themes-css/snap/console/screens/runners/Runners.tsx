// Runners (web-console 4.5, R5.23): live list with isolation named (UX-61), delete, replace a runner that is
// not managed.
import {
  Button,
  Empty,
  FilterBar,
  Message,
  Page,
  PageHeader,
  Pane,
  Stack,
  Status,
  Table,
  Tag,
  Text,
  TextLink,
  ViewFrame,
  type FilterDef,
  type SummaryItem,
  type Column,
  type StatusKind,
  ActionBar,
  LinkButton,
  type RowPress,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import {
  JOB_LIMIT,
  KEPT_WORDS as K,
  SIZE_NAME,
  type SizeName,
} from '../runnermodel/words';
import { useRunnerBulk } from './RunnerBulk';
import {
  removeRegistration,
  useRegistrations,
  type Registration,
} from '../../api/registrations';
import {
  RunnerRecordsTable,
  STATE_WORDS,
  WHOLE_ORG,
  labelsOf,
  machineIdOf,
  nameOf,
  recsOf,
  repoOf,
  stateOf,
  type Rec,
} from './RunnerRecords';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Ask, Load } from '../common';
import { needsYes } from '../repositories/plans';
import { OS_WORD, engineCause, oneStop } from './kinds';
import { useMachines } from '../../api/machines';
import { MachineLink, runnerPath } from '../crsp/common/links';
import { MACHINES_PATH, RUNNERS_ISSUES_PATH, RUNNERS_PATH } from '../crsp/common/paths';
import { WAITING_WORDS, pastGrace, settledFindings, waitingMs } from './waiting';
import { PageTabs, issuesLabel, usePageTab, type PageTab } from '../crsp/common/pageTabs';
import { FRAME_WORDS } from '../crsp/common/listParts';
import { REMOVE_WORDS as RW, RUNNER_WORDS as W } from '../crsp/setup/runners/words';
import { uncleanText } from './RunnerPage';
import { isSetupIssue } from '../doctor/areas';
import { ProblemLeftovers, useProblemActions } from '../doctor/ElementProblems';
import type { Finding } from '../doctor/fixClient';
import { ProblemTable } from '../doctor/ProblemTable';

type Runner = Schemas['Runner'];

/** LOOK393 (D717): a kept Linux runner placed by crsp for repositories that keep caches. */
export function forKeepCaches(r: Pick<Runner, 'os' | 'isolation'>): boolean {
  return r.os === 'linux' && r.isolation === 'persistent';
}

/** LOOK410 (D754, D757): a runner that keeps its state is Persistent, "(keeps caches)" only on Keep caches Linux; the others are Fresh. */
export function kindText(r: Pick<Runner, 'os' | 'isolation' | 'keeps_state'>): string {
  return forKeepCaches(r)
    ? W.kindPersistent
    : r.keeps_state || r.isolation === 'persistent'
      ? W.kindPersistentPlain
      : W.kindFresh;
}

/** UX-61: every runner names its isolation; a persistent runner also says its state is kept between jobs. */
export function isolationText(r: Pick<Runner, 'isolation' | 'keeps_state'>): string {
  return r.isolation === 'persistent' || r.keeps_state
    ? `${r.isolation}, keeps state between jobs`
    : r.isolation;
}

export function runnerStatus(r: Runner): { kind: StatusKind; word: string } {
  // CRSP809: a removal on its way owns the runner: the word follows the plan (runners R5.218).
  const removal = r.removal && r.removal.state !== 'done' ? r.removal : undefined;
  if (removal)
    return removal.state === 'stopped'
      ? { kind: 'off', word: RW.listStopped }
      : removal.state === 'failed'
        ? { kind: 'failed', word: RW.listFailed }
        : { kind: 'waiting', word: RW.listRunning(removal.current, removal.total) };
  // A runner whose clean-up failed takes no new job, whatever else it is (runners R5.90).
  if (r.unclean_reason) return { kind: 'waiting', word: 'not clean' };
  switch (r.state) {
    // LOOK327 (owner): Setup says whether a runner is registered and taking jobs, never what it is doing now.
    case 'idle':
    case 'busy':
      return { kind: 'ok', word: 'online' };
    case 'failed':
      return { kind: 'failed', word: 'failed' };
    case 'offline':
      return { kind: 'failed', word: 'offline' };
    case 'not_registered': {
      // LOOK498: a runner just made is waiting for GitHub to see it, not broken.
      const w = waitingMs(r);
      return w !== undefined
        ? { kind: 'waiting', word: WAITING_WORDS.status(w) }
        : { kind: 'failed', word: 'not registered' };
    }
    case 'creating':
      return { kind: 'waiting', word: WAITING_WORDS.status(waitingMs(r) ?? 0) };
    case 'stopped':
      return { kind: 'failed', word: 'stopped' };
    case 'unknown':
      return { kind: 'waiting', word: 'unknown' };
    case 'paused':
      // Paused: it keeps its registration and takes no new job (CRSP712).
      return { kind: 'off', word: 'paused' };
    case 'draining':
      // A remove is on its way: the row says so until the runner goes (CRSP712).
      return { kind: 'waiting', word: 'removing' };
    case 'removing':
      return { kind: 'waiting', word: 'removing' };
    default:
      return { kind: 'waiting', word: r.state };
  }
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
const FILTER_IDS = ['kind', 'machine', 'repo', 'state'] as const;

/** CRSP767, LOOK327: the state chips of the list are the management states: online, offline, paused. */
export const STATE_CHIPS = ['online', 'offline', 'paused'] as const;
type StateChip = (typeof STATE_CHIPS)[number];

/** The chip a runner belongs to; a removing or unclean runner is in none (Every state shows it). */
export function stateChipOf(r: Runner): StateChip | undefined {
  if (r.unclean_reason) return undefined;
  switch (r.state) {
    case 'busy':
    case 'idle':
      return 'online';
    case 'paused':
      return 'paused';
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
    (r.state === 'not_registered' && waitingMs(r) === undefined) ||
    pastGrace(r) ||
    r.state === 'stopped'
  );
}

/** The word of an issue row: the runner's state word, or "not managed". */
export function issueWord(r: Runner): { kind: StatusKind; word: string } {
  if (!r.managed && !r.unclean_reason && r.state !== 'failed')
    return { kind: 'waiting', word: 'not managed' };
  return runnerStatus(r);
}

/** One count on the title line: "20 runners", "2 not taking jobs". */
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
  isSetupIssue(f) && f.subject.kind === 'runner';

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

const isSize = (v: unknown): v is SizeName =>
  v === 'small' || v === 'medium' || v === 'large';

/** LOOK393 (D716): the size a runner is being changed to, which the controller puts on the runner while it drains. */
export function resizeOf(r: Runner): string | undefined {
  return (r as { resize?: { to: string } }).resize?.to;
}

// CRSP767 (prototype `runnerColumns`): the list is Status, Runner, Machine, Kind, System, Largest job (LOOK394, D720: a per-job
// cap that reserves nothing). LOOK326, LOOK327 (owner): no Running, Jobs today, CPU or Memory column and no busy or idle; Setup is
// about managing the pool, not what runs. No press sits on a list row; the fixes sit on the rows of the Issues tab.
const RUNNER_LIST_COLUMNS: Column<Runner>[] = [
  {
    id: 'state',
    header: 'Status',
    cell: (r) => {
      const st = runnerStatus(r);
      const to = resizeOf(r);
      return (
        <>
          <Status kind={st.kind} word={st.word} />
          {to ? <Text tone="muted">{K.resizing(to)}</Text> : null}
        </>
      );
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
    // LOOK393 (D713): the fleet list links each machine to its Runners tab, where runners are made and removed.
    cell: (r) => <MachineLink id={r.machine_id} name={r.machine_name} tab="runners" />,
    sort: (r) => r.machine_name,
    line: 2,
  },
  {
    id: 'iso',
    header: W.kindHeader,
    // LOOK410 (D754): the column says what the runner is, Fresh or Persistent; the isolation word (UX-61) is the hover text.
    cell: (r) => (
      <span title={isolationText(r)}>
        <Tag>{kindText(r)}</Tag>
      </span>
    ),
    sort: (r) => kindText(r),
    line: 2,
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
    header: JOB_LIMIT,
    cell: (r) => (isSize(r.size_class) ? SIZE_NAME[r.size_class] : 'not set'),
    sort: (r) => r.size_class ?? '',
    secondary: true,
  },
];

/**
 * LOOK388 (owner D687, "layout should be the same"): the one runners table. The Setup > Runners list and the Runners tab of a
 * machine page both draw it, so the columns and the look are the same; the tab passes only the runners of its machine.
 */
export function RunnerListTable({
  rows,
  caption = 'Every runner of the pool',
  selection,
  hideMachine = false,
}: {
  rows: readonly Runner[];
  caption?: string;
  /** LOOK393 (D714): ticks on the rows; the fleet list pauses and resumes the ticked ones. */
  selection?: { picked: ReadonlySet<string>; toggle: (id: string) => void } | undefined;
  /** The machine's own tab: every row is on this machine, so the Machine column is left out. */
  hideMachine?: boolean;
}) {
  return (
    <Table
      caption={caption}
      columns={
        hideMachine
          ? RUNNER_LIST_COLUMNS.filter((c) => c.id !== 'machine')
          : RUNNER_LIST_COLUMNS
      }
      rows={[...rows]}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.name} on ${r.machine_name}`}
      fold="lines"
      {...(selection
        ? {
            selected: selection.picked,
            onToggle: selection.toggle,
            toggleLabel: (r: Runner) => `Tick ${r.name}`,
          }
        : {})}
    />
  );
}

export function RunnersList() {
  const client = useClient();
  const dv = useVersion('doctor');
  const doctor = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, dv],
  );
  const allRunnerFindings =
    doctor.result.state === 'ready'
      ? doctor.result.data.items.filter(isRunnerFinding)
      : [];
  const navigate = useNavigate();
  const session = useSession();
  const v = useVersion('runners');
  const tab = usePageTab(tabsOf(0));
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { signal })),
    [],
    [v],
  );
  // LOOK498: a runner still waiting for GitHub is not a Doctor problem yet.
  const runnerFindings = settledFindings(
    allRunnerFindings,
    result.state === 'ready' ? result.data.items : [],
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
  // LOOK509 (CRSP837): the GitHub registrations beside the pool slots, read again with the runners.
  const regs = useRegistrations();
  const machines = useMachines().result;
  const machineList = machines.state === 'ready' ? machines.data.items : [];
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
  const kindId = fv.kind ?? '';
  const repoId = fv.repo ?? '';
  const [q, setQ] = useState('');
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

  // LOOK393 (D714): the fleet list ticks rows to pause or resume them; Remove lives on the machine's Runners tab.
  const bulk = useRunnerBulk(result.state === 'ready' ? result.data.items : [], () => {
    reload();
    regs.reload();
  });

  // LOOK509: Remove registration, the one fix of a registration whose pool slot is gone. Nothing goes before the person says yes.
  const [removingReg, setRemovingReg] = useState<Registration | undefined>(undefined);
  const delReg = useQuestion(
    async () => {
      if (!removingReg) return;
      try {
        await removeRegistration(client, removingReg.id);
      } catch (e) {
        throw new Error(
          `${W.removeFailed} ${e instanceof Error ? e.message : ''}`.trim(),
          { cause: e },
        );
      }
    },
    () => {
      setRemovingReg(undefined);
      regs.reload();
    },
  );
  const regRowPress = (r: Rec): RowPress | null => {
    if (r.kind !== 'reg' || r.reg.fix !== 'remove_registration') return null;
    const reg = r.reg;
    return {
      label: W.removeRegistration,
      kind: 'danger',
      onPress: () => {
        delReg.cancel();
        setRemovingReg(reg);
        delReg.ask(
          [W.removeLine1(reg.name, reg.repository ?? W.wholeOrg), W.removeLine2],
          [],
        );
      },
      disabled: !admin,
      reason: why,
    };
  };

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
  // LOOK483: the Issues tab's one primary runs the runner checks again (it never sends the person to Doctor).
  const checkAgain = useCommand(async () => {
    const checks = [...new Set(runnerFindings.map((f) => f.check))];
    await unwrap(client.POST('/api/v1/doctor/runs', { body: { scope: { checks } } }));
    doctor.reload();
  });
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
    // LOOK483 (UX-126): a row always has its one button; nothing to do from the row opens the runner's own page.
    return { label: `Open ${r.name}`, onPress: () => void navigate(runnerPath(r.id)) };
  };

  return (
    <Page>
      {result.state === 'ready' ? null : <PageHeader title={W.listTitle} />}
      <Load result={result} what="runners" reload={reload}>
        {(data) => {
          const notTaking = data.items.filter(
            (r) => r.state !== 'idle' && r.state !== 'busy',
          ).length;
          const issues = data.items.filter(hasIssue);
          // A runner the Doctor names is one issue, not two: its controller row is left out of the second table.
          const own = issues.filter(
            (r) =>
              !runnerFindings.some(
                (f) => f.subject.id === r.id || f.subject.name === r.name,
              ),
          );
          const tabs = tabsOf(own.length + runnerFindings.length);
          // LOOK509: one list of every record: the pool slots (the runners) and the GitHub registrations.
          const registrations =
            regs.result.state === 'ready' ? regs.result.data.items : [];
          const records = recsOf(data.items, registrations);
          const repoNames = [
            ...new Set(
              registrations.flatMap((g) => (g.repository ? [g.repository] : [])),
            ),
          ].sort();
          const filterDefs: FilterDef[] = [
            {
              id: 'kind',
              label: 'Kind',
              allLabel: W.allKinds,
              value: kindId,
              options: [
                { value: 'slot', label: W.kindSlot },
                { value: 'reg', label: W.kindRegistration },
              ],
            },
            {
              id: 'machine',
              label: 'Machine',
              allLabel: 'Every machine',
              value: machineId,
              options: machineList.map((m) => ({ value: m.id, label: m.name })),
            },
            {
              id: 'repo',
              label: 'Repo',
              allLabel: W.allRepos,
              value: repoId,
              options: [
                ...repoNames.map((n) => ({ value: n, label: n.replace(/^[^/]+\//, '') })),
                { value: WHOLE_ORG, label: W.wholeOrg },
              ],
            },
            {
              id: 'state',
              label: 'State',
              allLabel: W.allStates,
              value: stateChip,
              options: (['online', 'busy', 'offline', 'paused'] as const).map((w) => ({
                value: w,
                label: STATE_WORDS[w],
              })),
            },
          ];
          // LOOK498: this page has no Add button; the way to make a runner is the machine's Runners tab. The line sits
          // inside the first pane so the pane, not a bare line, is the block one page gap under the tab row (UX-69).
          const madeOnMachine = (
            <Text>
              {W.madeOnMachine} <TextLink to={MACHINES_PATH}>{W.openMachines}</TextLink>
            </Text>
          );
          const needle = q.trim().toLowerCase();
          const shown = records.filter(
            (r) =>
              (!kindId || r.kind === kindId) &&
              (!machineId || machineIdOf(r) === machineId) &&
              (!repoId || repoOf(r) === repoId) &&
              (!stateChip || stateOf(r) === stateChip) &&
              (!needle ||
                nameOf(r).toLowerCase().includes(needle) ||
                labelsOf(r).some((l) => l.toLowerCase().includes(needle))),
          );
          const shownSlots = shown.flatMap((r) =>
            r.kind === 'slot' ? [r.runner.id] : [],
          );
          return (
            <Stack>
              <PageHeader
                title={W.listTitle}
                facts={[
                  fact(data.items.length + registrations.length, 'runner', 'runners'),
                  ...(notTaking > 0
                    ? [fact(notTaking, 'not taking jobs', undefined, 'warning')]
                    : []),
                ]}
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
              {bulk.notices}
              {tab === 'issues' ? (
                <Pane
                  title={W.issuesTitle}
                  count={own.length + runnerFindings.length}
                  tone={own.length + runnerFindings.length > 0 ? 'problem' : undefined}
                >
                  {madeOnMachine}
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
              ) : records.length === 0 ? (
                <Pane title={W.allRunners} count={0}>
                  <Empty
                    title={W.empty}
                    action={<LinkButton to={MACHINES_PATH}>{W.openMachines}</LinkButton>}
                  />
                </Pane>
              ) : (
                // LOOK331: the filters and the list share the frame of the Pool views.
                <>
                  <Message tone="note">{W.kindHelp}</Message>
                  <ViewFrame
                    fullScreen={false}
                    title={W.allRunners}
                    count={shown.length}
                    filters={filterDefs}
                    words={FRAME_WORDS}
                    controls={
                      <FilterBar
                        label={W.allRunners}
                        filters={filterDefs}
                        onChange={setFv}
                        fold={false}
                        search={{
                          value: q,
                          onChange: setQ,
                          label: W.searchLabel,
                          placeholder: W.searchPlaceholder,
                        }}
                        extra={
                          shown.length > 0 ? (
                            <>
                              <Button
                                onPress={() => bulk.pick(shownSlots)}
                                disabled={shownSlots.length === 0}
                              >
                                {W.selectAll(shownSlots.length)}
                              </Button>
                              <Button
                                onPress={() => bulk.pick([])}
                                disabled={bulk.picked.size === 0}
                                title="Nothing is ticked."
                              >
                                {W.clearTicks}
                              </Button>
                            </>
                          ) : undefined
                        }
                        count={`${shown.length} ${shown.length === 1 ? 'runner' : 'runners'}`}
                      />
                    }
                  >
                    <>
                      {madeOnMachine}
                      <Text tone="muted">
                        {W.counts(
                          shown.length,
                          shown.filter((r) => r.kind === 'slot').length,
                          shown.filter((r) => r.kind === 'reg').length,
                        )}
                      </Text>
                      {shown.length === 0 ? (
                        <Message tone="note">{W.noMatch(records.length)}</Message>
                      ) : (
                        <RunnerRecordsTable
                          rows={shown}
                          picked={bulk.picked}
                          toggle={bulk.toggle}
                          action={{
                            label: W.removeRegistration,
                            wide: true,
                            name: (r) => nameOf(r),
                            press: regRowPress,
                          }}
                        />
                      )}
                    </>
                  </ViewFrame>
                </>
              )}
            </Stack>
          );
        }}
      </Load>
      <Ask
        title="Remove these runners?"
        intro="A runner with a job running finishes the job first. Its row says removing until it is gone. A runner that is not working goes at once."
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
        title={W.removeTitle(removingReg?.name ?? 'registration')}
        action={W.removeRegistration}
        busyLabel={W.removing}
        q={delReg.question}
        busy={delReg.busy}
        error={delReg.error}
        onCancel={() => {
          delReg.cancel();
          setRemovingReg(undefined);
        }}
        onConfirm={() => void delReg.confirm()}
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
      {/* UX-4: The Issues tab has its fixes on the rows, and Run checks again is its one primary (LOOK483: never Open Doctor on a page that lists the same rows). */}
      {tab === 'issues' && result.state === 'ready' ? (
        <ActionBar
          label="Issues"
          primary={
            <Button
              kind="primary"
              busy={checkAgain.busy}
              busyLabel="Checking"
              disabled={!admin || checkAgain.busy}
              reason={admin ? undefined : why}
              onPress={() => void checkAgain.run()}
            >
              Run checks again
            </Button>
          }
        />
      ) : null}
      {tab === 'list' && result.state === 'ready' && result.data.items.length > 0
        ? bulk.bar()
        : null}
    </Page>
  );
}
