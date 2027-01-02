// The pool facts the Now area, the machine pages and the layout visuals read (LOOK176: moved out of the old Overview).
import { budgetInUnits, budgetTotals } from '../budgetWords';
import {
  Card,
  ExternalButton,
  LevelBar,
  MeterList,
  Message,
  Status,
  TextLink,
  formatPercent,
  type OverviewScreenData,
} from '@snap/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useMachines, useRefreshTick } from '../../api/machines';
import { useVersion } from '../../live/LiveProvider';
import { HelpTerm } from '../help/HelpTerm';

type Machine = Schemas['Machine'];

export function machineStatus(m: Machine): {
  kind: 'ok' | 'waiting' | 'failed' | 'off';
  word: string;
} {
  if (m.recovery?.state === 'needs_recovery')
    return { kind: 'failed', word: 'needs recovery' };
  if (!m.online) return { kind: 'failed', word: 'offline' };
  if (m.state === 'draining') return { kind: 'waiting', word: 'finishing jobs' };
  if (m.state === 'drained') return { kind: 'off', word: 'paused' };
  if (m.state === 'removing') return { kind: 'waiting', word: 'removing' };
  return { kind: 'ok', word: 'online' };
}

/** The list says which machines exist; a live load event, when the stream has one, says how loaded they are now. */
export function withLiveLoad(m: Machine, live: Schemas['Overview'] | undefined): Machine {
  const l = live?.machines.find((x) => x.id === m.id);
  return l ? { ...m, ...(l.load ? { load: l.load } : {}), slots_used: l.slots_used } : m;
}

/** The memory, CPU and slot bars of a machine (shared by the Overview card and the Pool > Machines card). */
export function MachineLoadBars({
  m,
  children,
}: {
  m: Machine;
  /** More rows of the same list (UX-92), for example Swap. */
  children?: ReactNode;
}) {
  const mem = m.load?.memory_pct;
  const cpu = m.load?.cpu_pct;
  const budget = m.settings;
  // LOOK372 (D646): the load against the CI budget in GB and CPUs of the machine, never a percent.
  const total = budgetTotals(m);
  const ci = budgetInUnits(m);
  const memGb = mem === undefined ? undefined : Math.round((mem / 100) * total.gb);
  const cpus =
    cpu === undefined ? undefined : Math.round((cpu / 100) * total.cpus * 10) / 10;
  return (
    <MeterList>
      <LevelBar
        label="Memory"
        value={memGb ?? 0}
        max={Math.max(1, ci.gb)}
        text={
          memGb === undefined
            ? 'not known'
            : `${memGb} GB in use; CI budget ${ci.gb} of ${total.gb} GB`
        }
      />
      <LevelBar
        label="CPU"
        value={cpus ?? 0}
        max={Math.max(1, ci.cpus)}
        text={
          cpus === undefined
            ? 'not known'
            : `${cpus} CPUs in use; CI budget ${ci.cpus} of ${total.cpus} CPUs`
        }
      />
      <LevelBar
        label="Slots"
        help={<HelpTerm term="slot" />}
        value={m.slots_used}
        max={Math.max(1, budget.job_slots)}
        text={`${m.slots_used} of ${budget.job_slots}`}
      />
      {children}
    </MeterList>
  );
}

export function MachineCard({ m }: { m: Machine }) {
  const s = machineStatus(m);
  return (
    <Card title={m.name} machine to={`/pool/machines/${m.id}`}>
      <Status kind={s.kind} word={s.word} />
      <MachineLoadBars m={m} />
    </Card>
  );
}

/** One setting of the GitHub App is off: "Enable Device Flow". `crsp login` cannot sign anyone in until the owner of the
 * App turns it on, so the page names the setting and links to the App's settings page (github-integration R5.14). */
function DeviceFlowOffNote({ url }: { url?: string | undefined }) {
  return (
    <Message
      tone="needs-you"
      action={
        url ? (
          <ExternalButton href={url}>Open the App settings</ExternalButton>
        ) : undefined
      }
    >
      Device Flow is off for the GitHub App, so crsp login cannot sign anyone in. Turn on
      &quot;Enable Device Flow&quot; in the App settings on GitHub.
    </Message>
  );
}

/** The App-gone banner (github-integration R5.6): GitHub work is stopped, jobs that run keep running, and the
 * setup wizard is offered again. Nothing is drawn while the App answers or while the answer is not known. */
export function AppGoneBanner() {
  const client = useClient();
  const { result } = useLoad(
    () => unwrap(client.GET('/api/v1/github/app-health')),
    [client],
  );
  const health = result.state === 'ready' ? result.data : undefined;
  if (health && !health.gone && health.device_flow_off)
    return <DeviceFlowOffNote url={health.settings_url} />;
  if (!health?.gone) return null;
  return (
    <Message
      tone="problem"
      action={<TextLink to="/setup?wizard=1">Run the setup wizard again</TextLink>}
    >
      The GitHub App is gone. {health.reason ?? ''} crsp has stopped its GitHub work. Jobs
      that are running keep running.
    </Message>
  );
}

/**
 * The busy runners no tracked job explains (OPS100). The snapshot carries them; a runner or job event asks for the
 * Overview again, because the event stream does not move this list.
 */
export function useUntrackedBusy(
  o: Schemas['Overview'] | undefined,
): Schemas['UntrackedBusyRunner'][] {
  const client = useClient();
  const runnersAt = useVersion('runners');
  const jobsAt = useVersion('jobs');
  const [fresh, setFresh] = useState<Schemas['UntrackedBusyRunner'][] | undefined>();
  const ready = o !== undefined;
  useEffect(() => {
    if (!ready || (runnersAt === 0 && jobsAt === 0)) return;
    let on = true;
    unwrap(client.GET('/api/v1/overview'))
      .then((next) => {
        if (on) setFresh(next.untracked_busy ?? []);
      })
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [client, ready, runnersAt, jobsAt]);
  return fresh ?? o?.untracked_busy ?? [];
}

/** The data a layout's Overview reads: the live overview with each machine's live load, or undefined while it loads. */
export function overviewData(
  o: Schemas['Overview'] | undefined,
  list: ReturnType<typeof useMachines>['result'],
  lastEventAt: number | undefined,
): OverviewScreenData | undefined {
  if (!o) return undefined;
  const items = list.state === 'ready' ? list.data.items : o.machines;
  return {
    machines: items.map((m) => withLiveLoad(m, o)),
    running: o.running,
    queued: o.queued ?? [],
    queuedCount: o.queued_count,
    asOf: lastEventAt ?? Date.now(),
  };
}

/** A layout's Overview also reads these (CRSP508 wave 3); each is undefined until it has loaded. */
export interface OverviewExtras {
  finished: Schemas['Job'][] | undefined;
  repositories: string[] | undefined;
  timeline: Schemas['Timeline'] | undefined;
  /** The minutes saved today (CRSP508 wave 4), as the savings tile reads them. */
  savedMinutes: number | undefined;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The jobs that finished in the last 24 hours, the pool's repositories and the jobs over time, loaded only when a
 * layout arranges the Overview (`on`); the console's own Overview does not ask for them.
 */
export function useOverviewExtras(on: boolean): OverviewExtras {
  const client = useClient();
  const tick = useRefreshTick();
  const finished = useLoad(
    (signal) =>
      on
        ? unwrap(
            client.GET('/api/v1/jobs', {
              params: {
                query: {
                  state: 'done',
                  from: new Date(Date.now() - DAY_MS).toISOString(),
                  limit: 100,
                },
              },
              signal,
            }),
          ).then((p) => p.items)
        : Promise.resolve(undefined),
    [client, on, tick],
  );
  const repositories = useLoad(
    (signal) =>
      on
        ? unwrap(client.GET('/api/v1/github/repositories', { signal })).then((p) =>
            p.items.map((r) => r.full_name),
          )
        : Promise.resolve(undefined),
    [client, on],
  );
  const timeline = useLoad(
    (signal) =>
      on
        ? unwrap(client.GET('/api/v1/timeline', { params: { query: {} }, signal }))
        : Promise.resolve(undefined),
    [client, on, tick],
  );
  const saved = useLoad(
    (signal) =>
      on
        ? unwrap(
            client.GET('/api/v1/savings', {
              params: { query: { range: 'today' } },
              signal,
            }),
          ).then((r) => r.total.minutes)
        : Promise.resolve(undefined),
    [client, on, tick],
  );
  const value = <T,>(r: { result: { state: string; data?: T } }): T | undefined =>
    r.result.state === 'loading' ? undefined : r.result.data;
  return {
    finished: value(finished),
    repositories: value(repositories),
    timeline: value(timeline),
    savedMinutes: value(saved),
  };
}

/** The Overview data with the extras a layout reads. */
export function withExtras(
  data: OverviewScreenData | undefined,
  extras: OverviewExtras,
): OverviewScreenData | undefined {
  if (!data) return undefined;
  return {
    ...data,
    finished: extras.finished,
    repositories: extras.repositories,
    timeline: extras.timeline,
    savedMinutes: extras.savedMinutes,
  };
}
