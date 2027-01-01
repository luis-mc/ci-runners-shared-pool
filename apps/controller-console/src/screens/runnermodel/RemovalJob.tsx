// LOOK510 (owner 29 Dec; ported by CRSP920, owner decision D834): removing runners from the Runners pane is ONE change with ONE progress.
// The controller removes each runner by its own fixed plan (`RemovalPlan`, runners R5.4); this part reads those plans and draws them as one job:
//   - one headline that names the runner and its step ("Removing 2 runners: a (1 of 2), step 2 of 5: ..."), one bar for the steps of the whole
//     change, and a table of the steps of the runner that goes now;
//   - the pane is locked while it runs (the caller passes `locked` down) and says why; Stop ends it after the step that runs;
//   - a stopped or failed removal stays on screen, with its reason, until Close; the runner that did not go stays in the list;
//   - there is no confirm dialog: the rows and the footer ("Will remove 2 Windows runners.") are the confirm, and a removal can be stopped.
// The job is the list of runner ids of this press, kept in the tab's storage, so it is drawn again after a reload. Shared parts only:
// Message, Progress, Table, Status, Tag, Button, Cluster, Stack, Text. Rules: CORE-3, CORE-4, CORE-5, UX-6, UX-13, UX-38.
import {
  Button,
  Cluster,
  Message,
  Progress,
  Stack,
  Status,
  Table,
  Tag,
  Text,
  type Column,
} from '@crsp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { TIMING } from '../../timing';
import { stepName } from '../crsp/setup/runners/RemoveRunnerPage';
import { REMOVAL_WORDS as W } from './words';

type Plan = Schemas['RemovalPlan'];
type Step = Schemas['RemovalStep'];

/** What the job is now, read from its plans: running (any step goes), failed, stopped, or done (every runner is gone). */
export type RemovalStatus = 'running' | 'failed' | 'stopped' | 'done';

export interface RemovalJob {
  /** The runner ids of this press, in the order the controller gave them. */
  ids: string[];
  plans: Plan[];
  status: RemovalStatus;
  /** A Stop was asked: the step that runs finishes, then it ends. */
  stopping: boolean;
}

const key = (machineId: string) => `crsp-removal-job-${machineId}`;
const readIds = (machineId: string): string[] => {
  try {
    const raw = sessionStorage.getItem(key(machineId));
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const writeIds = (machineId: string, ids: string[]) => {
  try {
    if (ids.length > 0) sessionStorage.setItem(key(machineId), JSON.stringify(ids));
    else sessionStorage.removeItem(key(machineId));
  } catch {
    /* no storage: the job lasts until the page reloads */
  }
};

/** The status of a set of plans. Exported for the test. */
export function statusOf(plans: readonly Plan[]): RemovalStatus {
  if (plans.some((p) => p.state === 'running' || p.state === 'stopping'))
    return 'running';
  if (plans.some((p) => p.state === 'failed')) return 'failed';
  if (plans.some((p) => p.state === 'stopped')) return 'stopped';
  return 'done';
}

export interface RemovalModel {
  job: RemovalJob | undefined;
  /** The pane is locked: a removal goes. */
  locked: boolean;
  /** The runners still being removed (for the primary's busy word). */
  count: number;
  /** Starts the change (`apply` presses the controller) and then follows the removals it began. */
  start: (apply: () => Promise<void>) => Promise<boolean>;
  stop: () => void;
  retry: () => void;
  close: () => void;
  /** A problem of Stop or Try again. */
  problem: string | undefined;
  /** Stop or Try again is on its way. */
  busy: boolean;
  /** The press is on its way: the controller is asked and the removals it began are not read yet. */
  starting: boolean;
}

export function useRemovalJob(
  machineId: string,
  reload: () => void,
  onEnded?: () => void,
): RemovalModel {
  const client = useClient();
  const [ids, setIds] = useState<string[]>(() => readIds(machineId));
  const [plans, setPlans] = useState<Plan[]>([]);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const mounted = useRef(true);
  const was = useRef<RemovalStatus | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Another machine: its own job.
  useEffect(() => {
    setIds(readIds(machineId));
    setPlans([]);
    was.current = undefined;
  }, [machineId]);

  const readPlan = useCallback(
    async (id: string): Promise<Plan | undefined> => {
      try {
        return await unwrap(
          client.GET('/api/v1/runners/{runnerId}/removal', {
            params: { path: { runnerId: id } },
          }),
        );
      } catch (e) {
        if (e instanceof ApiError && e.code === 'not_found') return undefined;
        throw e;
      }
    },
    [client],
  );
  const readAll = useCallback(
    async (list: readonly string[]): Promise<Plan[]> => {
      const got = await Promise.all(
        list.map((id) => readPlan(id).catch(() => undefined)),
      );
      return got.filter((p): p is Plan => p !== undefined);
    },
    [readPlan],
  );

  const status = plans.length > 0 ? statusOf(plans) : undefined;
  // The job is read once when it is known (after a reload), then again every poll while a step goes.
  useEffect(() => {
    if (ids.length === 0) return;
    let live = true;
    void readAll(ids).then((ps) => {
      if (!live || !mounted.current) return;
      // Plans the controller no longer keeps (ten minutes after the runner is gone): the job is over.
      if (ps.length === 0) {
        writeIds(machineId, []);
        setIds([]);
        return;
      }
      setPlans(ps);
    });
    return () => {
      live = false;
    };
  }, [ids, machineId, readAll]);
  useEffect(() => {
    if (status !== 'running') return;
    const t = setInterval(() => {
      void readAll(ids).then((ps) => {
        if (mounted.current && ps.length > 0) setPlans(ps);
      });
    }, TIMING.planPollMs);
    return () => clearInterval(t);
  }, [status, ids, readAll]);
  // The runners are read again when the job ends: the list and the proposal show what is gone.
  useEffect(() => {
    if (was.current === 'running' && status && status !== 'running') {
      reload();
      onEnded?.();
    }
    was.current = status;
  }, [status, reload, onEnded]);

  const job: RemovalJob | undefined =
    ids.length > 0 && plans.length > 0
      ? {
          ids,
          plans: ids.flatMap((id) => plans.filter((p) => p.runner_id === id)),
          status: statusOf(plans),
          stopping: plans.some((p) => p.state === 'stopping'),
        }
      : undefined;

  const start = async (apply: () => Promise<void>): Promise<boolean> => {
    setStarting(true);
    try {
      return await begin(apply);
    } finally {
      if (mounted.current) setStarting(false);
    }
  };
  const begin = async (apply: () => Promise<void>): Promise<boolean> => {
    // What the plans said before the press: a plan that changed or appeared after it belongs to this change.
    const before = new Map<string, string>();
    let live: string[] = [];
    try {
      const list = await unwrap(client.GET('/api/v1/runners'));
      live = list.items.filter((r) => r.machine_id === machineId).map((r) => r.id);
      for (const p of await readAll(live)) before.set(p.runner_id, p.updated_at ?? '');
    } catch {
      /* the press still goes; the job is found from the plans that exist after it */
    }
    await apply();
    if (!mounted.current) return false;
    const after = await readAll(live);
    const mine = after.filter((p) => before.get(p.runner_id) !== (p.updated_at ?? ''));
    if (mine.length === 0) return false;
    const next = mine.map((p) => p.runner_id);
    writeIds(machineId, next);
    was.current = 'running';
    setPlans(mine);
    setIds(next);
    return true;
  };
  const doAll = async (
    pick: (p: Plan) => boolean,
    act: (p: Plan) => Promise<unknown>,
  ) => {
    setBusy(true);
    setProblem(undefined);
    try {
      await Promise.all(plans.filter(pick).map(act));
      const ps = await readAll(ids);
      if (mounted.current && ps.length > 0) setPlans(ps);
    } catch (e) {
      if (mounted.current) setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  return {
    job,
    locked: job?.status === 'running',
    count: job
      ? job.plans.filter((p) => p.state === 'running' || p.state === 'stopping').length
      : 0,
    start,
    stop: () =>
      void doAll(
        (p) => p.state === 'running' && p.can_stop,
        (p) =>
          unwrap(
            client.POST('/api/v1/runners/{runnerId}/removal/stop', {
              params: { path: { runnerId: p.runner_id } },
            }),
          ),
      ),
    // Start and retry are one call: DELETE with a yes goes on from the step that did not finish.
    retry: () =>
      void doAll(
        (p) => p.state === 'failed' || p.state === 'stopped',
        (p) =>
          unwrap(
            client.DELETE('/api/v1/runners/{runnerId}', {
              params: { path: { runnerId: p.runner_id }, query: { confirm: true } },
            }),
          ),
      ),
    close: () => {
      writeIds(machineId, []);
      setIds([]);
      setPlans([]);
      was.current = undefined;
      reload();
      onEnded?.();
    },
    problem,
    busy,
    starting,
  };
}

const STATE_KIND = {
  waiting: 'off',
  running: 'running',
  done: 'ok',
  failed: 'failed',
  skipped: 'off',
} as const;

/** The plan that goes now: the running one, else the one that failed or stopped, else the first. */
const nowOf = (j: RemovalJob): Plan | undefined =>
  j.plans.find((p) => p.state === 'running' || p.state === 'stopping') ??
  j.plans.find((p) => p.state === 'failed' || p.state === 'stopped') ??
  j.plans[0];

/** The progress line, the bar and the steps of the runner that goes now; or the result line when it ended. Plain words (REMOVAL_WORDS). */
export function RemovalPanel({ m }: { m: RemovalModel }) {
  const j = m.job;
  if (!j) return null;
  const n = j.plans.length;
  const names = (ps: readonly Plan[]) => ps.map((p) => p.runner_name).join(', ');
  const gone = j.plans.filter((p) => p.state === 'done');
  const left = j.plans.filter((p) => p.state !== 'done');
  const problem = m.problem ? (
    <Message tone="problem" dismissible={false}>
      {m.problem}
    </Message>
  ) : null;
  if (j.status === 'done') {
    return (
      <Stack>
        <Message
          tone="done"
          dismissible={false}
          action={<Button onPress={m.close}>{W.close}</Button>}
        >
          {W.doneTitle(n, names(j.plans))}
        </Message>
      </Stack>
    );
  }
  const actions = (
    <Cluster>
      <Button onPress={m.close} disabled={m.busy}>
        {W.close}
      </Button>
      <Button kind="primary" onPress={m.retry} busy={m.busy} busyLabel={W.tryAgain}>
        {W.tryAgain}
      </Button>
    </Cluster>
  );
  if (j.status === 'stopped') {
    return (
      <Stack>
        <Message tone="needs-you" dismissible={false} action={actions}>
          {`${W.stoppedTitle(gone.length, n)} ${W.stoppedRest(names(gone), names(left))}`}
        </Message>
        {problem}
      </Stack>
    );
  }
  const now = nowOf(j);
  if (!now) return null;
  const stepAt = (p: Plan): Step | undefined => p.steps[Math.max(0, p.current - 1)];
  if (j.status === 'failed') {
    const at = j.plans.find((p) => p.state === 'failed') ?? now;
    const failed = at.steps.find((s) => s.state === 'failed');
    return (
      <Stack>
        <Message tone="problem" dismissible={false} action={actions}>
          {`${W.failedTitle(at.runner_name, failed ? stepName(failed) : '')} ${at.reason ?? failed?.reason ?? W.noReason} ${W.failedRetry(names(left))}`}
        </Message>
        {problem}
      </Stack>
    );
  }
  const doneSteps = j.plans.reduce(
    (a, p) =>
      a + p.steps.filter((s) => s.state === 'done' || s.state === 'skipped').length,
    0,
  );
  const allSteps = j.plans.reduce((a, p) => a + Math.max(p.total, p.steps.length), 0);
  const at = stepAt(now);
  const k = Math.max(1, j.plans.indexOf(now) + 1);
  const headline = (j.stopping ? W.stoppingHeadline : W.headline)(
    n,
    now.runner_name,
    k,
    Math.max(1, now.current),
    Math.max(now.total, now.steps.length),
    at ? stepName(at) : '',
  );
  const columns: Column<Step>[] = [
    {
      id: 'step',
      header: W.colStep,
      cell: (s) => <Tag>{stepName(s)}</Tag>,
      grow: 1,
      line: 1,
    },
    {
      id: 'state',
      header: W.colState,
      cell: (s) => <Status kind={STATE_KIND[s.state]} word={W.stepState[s.state]} />,
      kind: 'fit',
      line: 1,
    },
  ];
  return (
    <Stack>
      <Message tone="note" dismissible={false}>
        {headline}
      </Message>
      <Progress
        label={W.progressLabel(doneSteps, allSteps)}
        value={doneSteps}
        max={allSteps}
      />
      <Table
        caption={W.caption(now.runner_name)}
        columns={columns}
        rows={now.steps}
        rowKey={(s) => `${s.kind}:${s.target}`}
        rowLabel={(s) => stepName(s)}
      />
      <Text tone="muted">{j.stopping ? W.stopping : W.lockedNote}</Text>
      {problem}
    </Stack>
  );
}
