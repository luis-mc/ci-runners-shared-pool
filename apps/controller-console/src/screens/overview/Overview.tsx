// Overview (web-console 4.2, R5.20): machines with load bars, the queue count, the running jobs and today's
// minutes saved, live. It has no command; each item links to its screen (UX-52).
import {
  Card,
  CardGrid,
  Empty,
  ExternalButton,
  LevelBar,
  Loading,
  MeterList,
  Message,
  Page,
  PageHeader,
  Pane,
  Section,
  Status,
  TextLink,
  formatPercent,
  useLayout,
  useMachineCardForm,
  type OverviewScreenData,
  type OverviewSlots,
} from '@crsp/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLiveState, useLiveStore, useVersion } from '../../live/LiveProvider';
import { useLoad } from '../../api/hooks';
import { TopFinding } from '../doctor/TopFinding';
import { useMachines, useRefreshTick } from '../../api/machines';
import { Load } from '../common';
import { BestNextChange } from '../insights/OverviewLine';
import { SavingsTiles } from '../savings/Tiles';
import { PoolCountTiles } from '../pool/PoolSection';
import { poolCounts } from '../pool/poolWords';
import { SlotTimeline } from '../pool/SlotTimeline';
import {
  NextToStart,
  UntrackedBusyNotice,
  OverviewMachineCard,
  RoutingLabelsPane,
  TimerAlert,
} from './OverviewPanes';
import { HowCrspWorks } from './HowCrspWorks';
import { OverviewWithView } from './OverviewWithView';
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
  if (m.state === 'drained') return { kind: 'off', word: 'not taking jobs' };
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
  return (
    <MeterList>
      <LevelBar
        label="Memory"
        value={mem ?? 0}
        max={budget.budget_memory_pct}
        text={
          mem === undefined
            ? 'not known'
            : `${formatPercent(mem)} of ${formatPercent(budget.budget_memory_pct)}`
        }
      />
      <LevelBar
        label="CPU"
        value={cpu ?? 0}
        max={budget.budget_cpu_pct}
        text={
          cpu === undefined
            ? 'not known'
            : `${formatPercent(cpu)} of ${formatPercent(budget.budget_cpu_pct)}`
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
    <Card title={m.name} machine to={`/setup/machines/${m.id}`}>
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

/** In Mission Control (CRSP509) the machine cards sit in one pane, Machines with their count, as the prototype has
 * them; every other layout keeps the bare grid. */
function MachineUnits({
  form,
  count,
  children,
}: {
  form: ReturnType<typeof useMachineCardForm>;
  count: number;
  children: ReactNode;
}) {
  return form === 'unit' ? (
    <Pane title="Machines" count={count}>
      {children}
    </Pane>
  ) : (
    <>{children}</>
  );
}

/**
 * The busy runners no tracked job explains (OPS100). The snapshot carries them; a runner or job event asks for the
 * Overview again, because the event stream does not move this list.
 */
function useUntrackedBusy(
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

export function Overview() {
  const form = useMachineCardForm();
  const client = useClient();
  const live = useLiveState();
  const liveStore = useLiveStore();
  const [firstPaint, setFirstPaint] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [why, setWhy] = useState('');
  const store = live.overview;

  // The stream starts with a snapshot. If it is slow, load the overview once so the first screen is quick (R6.12).
  useEffect(() => {
    if (store) return;
    let on = true;
    unwrap(client.GET('/api/v1/overview'))
      .then((first) => {
        if (!on) return;
        liveStore.seed(first);
        setFirstPaint('ready');
      })
      .catch((e: unknown) => {
        if (!on) return;
        setFirstPaint('failed');
        setWhy(e instanceof Error ? e.message : 'The controller did not answer.');
      });
    return () => {
      on = false;
    };
  }, [client, store, liveStore]);

  const o = store;
  const untracked = useUntrackedBusy(o);
  // The machines come from the one machine list the header and the Machines page read (UX-19).
  const machines = useMachines();
  // CRSP508: a layout may arrange the Overview its own way, over the same data and the same parts.
  const layout = useLayout();
  const Template = layout.screens?.overview;
  // These layouts read their own extra data (OverviewWithView); Radar reads the lighter extras below.
  const withView = ['bulletin', 'classic', 'gates', 'pixel', 'prompt', 'sheet'].includes(
    layout.slug,
  );
  const extras = useOverviewExtras(Template !== undefined && !withView);
  const title = 'Overview';
  const lead = 'The pool at a glance. Open a card for the detail.';
  const loadState =
    !o && firstPaint !== 'failed' ? (
      <Section title="The pool">
        <Loading what="Loading the overview" />
      </Section>
    ) : !o && firstPaint === 'failed' ? (
      <Section title="The pool">
        <Message tone="problem">
          Could not load the overview. {why} The console keeps trying.
        </Message>
      </Section>
    ) : null;
  const slots: OverviewSlots = {
    notices: (
      <>
        <AppGoneBanner />
        <TopFinding />
        <HowCrspWorks />
        {loadState}
      </>
    ),
    tiles: o ? <PoolCountTiles counts={poolCounts(o)} /> : null,
    savings: o ? <SavingsTiles /> : null,
    alert: o ? (
      <>
        <TimerAlert running={o.running} />
        <UntrackedBusyNotice runners={untracked} />
      </>
    ) : null,
    bestNext: o ? <BestNextChange /> : null,
    machines: o ? (
      <Load result={machines.result} what="machines" reload={machines.reload}>
        {(data) =>
          data.items.length === 0 ? (
            <Empty
              title="No machine is in the pool yet. Add a machine so jobs have somewhere to run."
              action={<TextLink to="/setup/machines/add">Add a machine</TextLink>}
            />
          ) : (
            <MachineUnits form={form} count={data.items.length}>
              <CardGrid>
                {data.items.map((m) => (
                  <OverviewMachineCard
                    key={m.id}
                    m={withLiveLoad(m, store)}
                    running={o.running}
                  />
                ))}
              </CardGrid>
            </MachineUnits>
          )
        }
      </Load>
    ) : null,
    nextToStart: o ? (
      <NextToStart
        queued={o.queued ?? []}
        count={o.queued_count}
        readAt={live.lastEventAt ?? Date.now()}
      />
    ) : null,
    labels: o ? <RoutingLabelsPane jobs={[...o.running, ...(o.queued ?? [])]} /> : null,
    timeline: o ? (
      <Section
        title="Jobs over time"
        hint="Each row is a slot of a machine. Scroll left for the past, right for the forecast."
      >
        <SlotTimeline compact={form !== 'terminal'} />
      </Section>
    ) : null,
  };
  const page = (
    <Page>
      <PageHeader title={title} lead={lead} />
      {slots.notices}
      {o ? (
        <>
          {slots.tiles}
          {slots.savings}
          {slots.alert}
          {slots.bestNext}
          {slots.machines}
          <CardGrid>
            {slots.nextToStart}
            {slots.labels}
          </CardGrid>
          {slots.timeline}
        </>
      ) : null}
    </Page>
  );
  if (!Template) return page;
  if (!withView)
    return (
      <Template
        title={title}
        lead={lead}
        data={withExtras(overviewData(o, machines.result, live.lastEventAt), extras)}
        slots={slots}
      >
        {page}
      </Template>
    );
  const data = overviewData(o, machines.result, live.lastEventAt);
  return (
    <OverviewWithView
      Template={Template}
      title={title}
      lead={lead}
      data={data}
      slots={slots}
      overview={o}
      machines={(machines.result.state === 'ready'
        ? machines.result.data.items
        : (o?.machines ?? [])
      ).map((m) => withLiveLoad(m, o))}
      readAt={live.lastEventAt ?? Date.now()}
    >
      {page}
    </OverviewWithView>
  );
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
