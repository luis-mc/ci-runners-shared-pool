// Runners (web-console 4.5, R5.23): live list with isolation named (UX-61), delete, replace a runner that is
// not managed.
import {
  Button,
  Empty,
  LinkButton,
  Message,
  Page,
  Pane,
  Section,
  Stack,
  Status,
  Table,
  Tag,
  Text,
  TextLink,
  formatDuration,
  SummaryLine,
  type SummaryItem,
  useNow,
  type Column,
  type StatusKind,
  ActionBar,
  selectedStatus,
  type RowPress,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Ask, Load } from '../common';
import { needsYes } from '../repositories/plans';
import { KIND_NAMES, OS_WORD, engineCause, oneStop } from './kinds';
import { useMachines } from '../../api/machines';
import { keepsText, uncleanText } from './RunnerPage';
import { RunnerFilterBar } from './RunnerFilters';
import { RunnersByMachine, runnersLead } from './RunnersByMachine';

type Runner = Schemas['Runner'];
type SizeClass = NonNullable<Runner['size_class']>;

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

export function RunnersList() {
  const client = useClient();
  const navigate = useNavigate();
  const session = useSession();
  const now = useNow();
  const v = useVersion('runners');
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
  const [q, setQ] = useState('');
  const [os, setOs] = useState<'' | 'linux' | 'windows' | 'macos'>('');
  const [iso, setIso] = useState<'' | Exclude<Schemas['Isolation'], 'persistent'>>('');
  const [kind, setKind] = useState<'' | Schemas['RunnerKind']>('');
  const [size, setSize] = useState<'' | SizeClass>('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  // The runners the open Remove question is about: the ticked ones, or the one row (CRSP712).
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
      setPicked(new Set());
      setRemoveIds([]);
      reload();
    },
  );

  // CRSP712: Pause keeps the registration and takes no new job (a running job finishes); Resume undoes it.
  const [pausingId, setPausingId] = useState<string | undefined>(undefined);
  const pauseOne = useCommand(async (r: Runner, what: 'pause' | 'resume') => {
    setPausingId(r.id);
    try {
      await unwrap(
        client.POST(
          what === 'pause'
            ? '/api/v1/runners/{runnerId}/pause'
            : '/api/v1/runners/{runnerId}/resume',
          { params: { path: { runnerId: r.id } } },
        ),
      );
      reload();
    } finally {
      setPausingId(undefined);
    }
  });
  const [bulkWord, setBulkWord] = useState<'Pausing' | 'Resuming' | undefined>(undefined);
  const bulk = useCommand(async (rs: readonly Runner[], what: 'pause' | 'resume') => {
    setBulkWord(what === 'pause' ? 'Pausing' : 'Resuming');
    try {
      for (const r of rs) {
        try {
          await unwrap(
            client.POST(
              what === 'pause'
                ? '/api/v1/runners/{runnerId}/pause'
                : '/api/v1/runners/{runnerId}/resume',
              { params: { path: { runnerId: r.id } } },
            ),
          );
        } catch (e) {
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
      setPicked(new Set());
      reload();
    } finally {
      setBulkWord(undefined);
    }
  });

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

  // github-integration R5.33: the yes path for an offline runner whose machine cannot remove it.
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

  // runners R5.141: Register again, for a runner whose registration GitHub deleted.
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

  const columns: Column<Runner>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (r) => <TextLink to={`/setup/pool/runners/${r.id}`}>{r.name}</TextLink>,
      title: (r) => r.name,
      // The name is as wide as the longest name and never breaks inside it (CRSP495, UX-72).
      kind: 'fit',
      sort: (r) => r.name,
    },
    {
      id: 'iso',
      header: 'Type',
      cell: (r) => <Tag>{typeTag(r)}</Tag>,
      kind: 'fit',
      // The whole words of UX-61 are the hover text; the backend and the kind are on the runner's page (UX-72).
      title: (r) =>
        [
          isolationText(r),
          `${r.os} ${r.arch}, ${r.backend}`,
          [KIND_NAMES[r.kind], keepsText(r)].filter(Boolean).join('. '),
        ].join('. '),
      sort: (r) => r.isolation,
    },
    {
      id: 'size',
      header: 'Size',
      cell: (r) => (r.size_class ? <Tag>{r.size_class}</Tag> : 'not set'),
      kind: 'fit',
      title: (r) => r.size_class ?? 'No size class is set for this runner.',
      sort: (r) => r.size_class ?? '',
    },
    {
      id: 'system',
      header: 'System',
      cell: (r) => <Tag>{OS_WORD[r.os]}</Tag>,
      kind: 'fit',
      title: (r) => `${OS_WORD[r.os]} ${r.arch}`,
      sort: (r) => r.os,
    },
    {
      id: 'state',
      header: 'State',
      cell: (r) => {
        const s = runnerStatus(r);
        const cause = engineCause(r, machineList);
        if (!cause) return <Status kind={s.kind} word={s.word} />;
        return (
          <Stack gap="tight">
            <Status kind={s.kind} word={s.word} />
            <Text>{cause.words}</Text>
            <TextLink to={cause.to}>Fix the engine</TextLink>
          </Stack>
        );
      },
      grow: 3,
      long: (r) => {
        const full = r.unclean_reason
          ? uncleanText(r.unclean_reason)
          : (r.reason ?? (r.state === 'failed' ? r.failed_reason : null));
        return full ? { full: oneStop(full) } : null;
      },
      sort: (r) => r.state,
    },
    {
      id: 'job',
      header: 'Current job',
      cell: (r) => currentJobText(r, now),
      kind: 'grow',
      title: (r) => currentJobText(r, now),
      secondary: true,
    },
    {
      id: 'managed',
      header: 'Managed',
      kind: 'fit',
      // UX-72 (4): a column shows a value; the press for the row is the row action, last column.
      cell: (r) => (r.managed ? 'yes' : 'no'),
      sort: (r) => (r.managed ? 'yes' : 'no'),
    },
  ];

  // UX-72 (4): one press per row in the row action column, with the word of the work it does. A runner whose
  // registration GitHub deleted registers again; one whose service stopped starts; a failed one is removed; an
  // offline one has its registration deleted; one the pool does not manage is replaced.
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
    if (canResume(r))
      return {
        label: 'Resume',
        onPress: () => void pauseOne.run(r, 'resume'),
        busy: pauseOne.busy && pausingId === r.id,
        busyLabel: 'Resuming',
        disabled: !admin || pauseOne.busy,
        reason: why,
      };
    if (canPause(r))
      return {
        label: 'Pause',
        onPress: () => void pauseOne.run(r, 'pause'),
        busy: pauseOne.busy && pausingId === r.id,
        busyLabel: 'Pausing',
        disabled: !admin || pauseOne.busy,
        reason: why,
      };
    return null;
  };

  const chosen = (result.state === 'ready' ? result.data.items : []).filter((r) =>
    picked.has(r.id),
  );
  const toPause = chosen.filter(canPause);
  const toResume = chosen.filter(canResume);
  const toRemove = chosen.filter(canRemove);
  const noTick = 'Tick one or more runners in the list first.';
  const count = (n: number) => `${n} ${n === 1 ? 'runner' : 'runners'}`;

  return (
    <Page>
      <Text tone="muted">
        {result.state === 'ready'
          ? runnersLead(result.data.items.length, machineList.length)
          : 'The runners of the pool, by machine. They serve every repository that uses the pool.'}
      </Text>
      <Load result={result} what="runners" reload={reload}>
        {(data) => {
          const rows = data.items.filter(
            (r) =>
              (!os || r.os === os) &&
              (!iso || r.isolation === iso) &&
              (!kind || r.kind === kind) &&
              (!size || r.size_class === size) &&
              `${r.name} ${r.machine_name} ${r.labels.join(' ')}`
                .toLowerCase()
                .includes(q.trim().toLowerCase()),
          );
          if (data.items.length === 0)
            return (
              <Section title="Runners" count={0}>
                <Empty title="No runners yet. Use Add runners at the top to start." />
              </Section>
            );
          return (
            <Stack>
              <SummaryLine {...runnerSummary(data.items)} />
              {machineList.length > 0 ? (
                <RunnersByMachine machines={machineList} runners={data.items} />
              ) : null}
              {again.error ? (
                <Message tone="problem">{`Could not register again. ${again.error}`}</Message>
              ) : null}
              {start.error ? (
                <Message tone="problem">{`Could not start. ${start.error}`}</Message>
              ) : null}
              {pauseOne.error ? (
                <Message tone="problem">{`Could not pause or resume. ${pauseOne.error}`}</Message>
              ) : null}
              {bulk.error ? (
                <Message tone="problem">{`Could not pause or resume. ${bulk.error}`}</Message>
              ) : null}
              {cleanNow.error ? (
                <Message tone="problem">{`Could not clean up. ${cleanNow.error}`}</Message>
              ) : null}
              {data.items.some((r) => r.state === 'failed') ? (
                <Message
                  tone="needs-you"
                  action={
                    <LinkButton to="/setup/pool/runners/add">Add runners</LinkButton>
                  }
                >
                  {failedWords(
                    data.items.filter((r) => r.state === 'failed').length,
                    data.items.filter((r) => r.state === 'failed' && r.can_reregister)
                      .length,
                  )}
                </Message>
              ) : null}
              <Section title="Runners" count={rows.length}>
                <Stack>
                  <RunnerFilterBar
                    state={{ q, os, iso, kind, size }}
                    set={(key, value) => {
                      if (key === 'q') setQ(value);
                      else if (key === 'os') setOs(value as typeof os);
                      else if (key === 'iso') setIso(value as typeof iso);
                      else if (key === 'kind') setKind(value as typeof kind);
                      else setSize(value as typeof size);
                    }}
                    shown={rows.length}
                    selection={
                      <>
                        <Button onPress={() => setPicked(new Set(rows.map((r) => r.id)))}>
                          {`Select all ${rows.length}`}
                        </Button>
                        <Button
                          onPress={() => setPicked(new Set())}
                          disabled={picked.size === 0}
                          title="Nothing is selected."
                        >
                          Clear
                        </Button>
                      </>
                    }
                  />
                  {rows.length === 0 ? (
                    <Message
                      tone="note"
                      action={
                        <Button
                          onPress={() => {
                            setQ('');
                            setOs('');
                            setIso('');
                            setKind('');
                            setSize('');
                          }}
                        >
                          Clear search and filters
                        </Button>
                      }
                    >
                      {data.items.length} runners are hidden by the search and the
                      filters. Clear them to see all.
                    </Message>
                  ) : null}
                </Stack>
              </Section>
              {rows.length > 0 ? (
                <Stack>
                  {groupByMachine(rows).map((g) => (
                    <Pane
                      key={g.id}
                      title={`Machine ${g.name}`}
                      count={g.rows.length}
                      to={`/setup/pool/machines/${g.id}`}
                    >
                      <Table
                        caption={`Runners on ${g.name}`}
                        columns={columns}
                        rows={g.rows}
                        rowKey={(r) => r.id}
                        expandLabel="Full error"
                        rowLabel={(r) => r.name}
                        oneLine
                        action={{
                          label: 'Action',
                          wide: true,
                          name: (r) => r.name,
                          press: rowPress,
                        }}
                        selected={picked}
                        onToggle={(k) =>
                          setPicked((p) => {
                            const n = new Set(p);
                            if (n.has(k)) n.delete(k);
                            else n.add(k);
                            return n;
                          })
                        }
                        toggleLabel={(r) => `Select ${r.name}`}
                      />
                    </Pane>
                  ))}
                </Stack>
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
      <ActionBar
        status={
          chosen.length > 0
            ? selectedStatus(chosen.length)
            : 'Tick runners to pause, resume or remove them.'
        }
        secondary={
          <>
            <Button
              disabled={!admin || toPause.length === 0 || bulk.busy}
              reasonQuiet
              reason={
                !admin
                  ? why
                  : chosen.length === 0
                    ? noTick
                    : toPause.length === 0
                      ? 'None of the ticked runners can be paused. Only a managed persistent runner can.'
                      : undefined
              }
              busy={bulk.busy && bulkWord === 'Pausing'}
              busyLabel="Pausing"
              onPress={() => void bulk.run(toPause, 'pause')}
            >
              {toPause.length > 0 ? `Pause ${count(toPause.length)}` : 'Pause'}
            </Button>
            <Button
              disabled={!admin || toResume.length === 0 || bulk.busy}
              reasonQuiet
              reason={
                !admin
                  ? why
                  : chosen.length === 0
                    ? noTick
                    : toResume.length === 0
                      ? 'None of the ticked runners is paused.'
                      : undefined
              }
              busy={bulk.busy && bulkWord === 'Resuming'}
              busyLabel="Resuming"
              onPress={() => void bulk.run(toResume, 'resume')}
            >
              {toResume.length > 0 ? `Resume ${count(toResume.length)}` : 'Resume'}
            </Button>
            <Button
              kind="danger"
              disabled={!admin || toRemove.length === 0}
              reasonQuiet
              reason={
                !admin
                  ? why
                  : chosen.length === 0
                    ? noTick
                    : toRemove.length === 0
                      ? 'The ticked runners are already going.'
                      : undefined
              }
              onPress={() => {
                setRemoveIds(toRemove.map((r) => r.id));
                del.ask(
                  toRemove.map((r) => `Runner ${r.name}`),
                  toRemove.flatMap((r) =>
                    r.current_job
                      ? [`${r.current_job.repository} ${r.current_job.job_name}`]
                      : [],
                  ),
                );
              }}
            >
              {toRemove.length > 0 ? `Remove ${count(toRemove.length)}` : 'Remove'}
            </Button>
          </>
        }
        primary={
          <Button
            kind="primary"
            disabled={!admin}
            reason={admin ? undefined : why}
            onPress={() => void navigate('/setup/pool/runners/add')}
          >
            Add runners
          </Button>
        }
      />
    </Page>
  );
}
