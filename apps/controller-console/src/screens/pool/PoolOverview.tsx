// Pool > Overview (LOOK56, option B; LOOK70: no timeline, as the approved prototype): the queue plan, the running jobs and the routing labels in use. It only shows
// and links (UX-52).
import {
  Empty,
  Pane,
  Section,
  Status,
  Table,
  Text,
  TextLink,
  formatDuration,
  useLayout,
  useMachineCardForm,
  type Column,
} from '@crsp/ui';
import type { ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useMachines } from '../../api/machines';
import { jobNames, unitStatus } from '../overview/OverviewPanes';
import { withLiveLoad } from '../overview/Overview';
import { useNow } from '@crsp/ui';
import { jobStatus, ranSeconds, type Job } from '../jobs/words';
import { WithOverview } from './OverviewState';
import { labelKey, needsYou, placeWords, startsAbout, waitWords } from './poolWords';

type Runner = Schemas['Runner'];

/**
 * A section of the pool. The command that reads what it shows is the layout's to draw (CRSP508): a layout with its
 * own Pool arrangement shows it in the head of the section, as the pane's own `cli`; every other layout draws the
 * plain section.
 */
function PoolBox({
  title,
  count,
  hint,
  actions,
  cli,
  tone,
  children,
}: {
  title: string;
  count?: number | undefined;
  hint?: string | undefined;
  actions?: ReactNode | undefined;
  cli?: string | undefined;
  /** The edge colour of the pane in a layout that arranges the pool itself (a problem in the block). */
  tone?: 'problem' | undefined;
  children: ReactNode;
}) {
  const own = useLayout().screens?.pool !== undefined;
  // Terminal (LOOK93): the hint and the link share the one line under the title, as the prototype draws it.
  const terminal = useMachineCardForm() === 'terminal';
  if (!own && terminal && (hint || actions))
    return (
      <Section title={title} count={count}>
        <Text tone="muted">
          {hint} {actions}
        </Text>
        {children}
      </Section>
    );
  if (!own || cli === undefined)
    return (
      <Section title={title} count={count} hint={hint} actions={actions}>
        {children}
      </Section>
    );
  return (
    <Pane title={title} count={count} actions={actions} cli={cli} tone={tone}>
      {hint ? <Text tone="muted">{hint}</Text> : null}
      {children}
    </Pane>
  );
}

type Machine = Schemas['Machine'];

const sentence = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);

/** Terminal (LOOK93): the machines of the pool above the queue plan, one row each, as the prototype draws them. */
function MachinesTable({
  running,
  overview,
}: {
  running: readonly Job[];
  overview: Schemas['Overview'];
}) {
  const { result } = useMachines();
  if (result.state !== 'ready' || result.data.items.length === 0) return null;
  const rows = result.data.items.map((m) => withLiveLoad(m, overview));
  const columns: Column<Machine>[] = [
    {
      id: 'machine',
      header: 'Machine',
      cell: (m) => <TextLink to={`/pool/machines/${m.id}`}>{m.name}</TextLink>,
    },
    { id: 'state', header: 'State', cell: (m) => sentence(unitStatus(m).word) },
    {
      id: 'slots',
      header: 'Slots in use',
      cell: (m) => `${m.slots_used} of ${m.settings.job_slots}`,
    },
    { id: 'now', header: 'Now', cell: (m) => jobNames(m, running).join(', ') },
  ];
  return (
    <Section title="Machines" count={rows.length}>
      <Table
        caption="Machines of the pool"
        columns={columns}
        rows={rows}
        rowKey={(m) => m.id}
      />
    </Section>
  );
}

export function PoolOverview() {
  const terminal =
    useMachineCardForm() === 'terminal' && useLayout().screens?.pool === undefined;
  return (
    <WithOverview>
      {(o, readAt) => (
        <>
          {terminal ? <MachinesTable running={o.running} overview={o} /> : null}
          <QueuePlanTable queued={o.queued ?? []} readAt={readAt} />
          <RunningTable running={o.running} />
          <RoutingLabels jobs={[...o.running, ...(o.queued ?? [])]} />
        </>
      )}
    </WithOverview>
  );
}

function QueuePlanTable({ queued, readAt }: { queued: readonly Job[]; readAt: number }) {
  const rows = [...queued].sort(
    (a, b) => (a.queue_position ?? 1e9) - (b.queue_position ?? 1e9),
  );
  const columns: Column<Job>[] = [
    { id: 'n', header: '#', cell: (j) => String(rows.indexOf(j) + 1) },
    {
      id: 'job',
      header: 'Job',
      cell: (j) => `${j.job_name} ${j.repository} #${j.run_id}`,
    },
    {
      id: 'why',
      header: 'Why it waits',
      cell: (j) => (
        <>
          {waitWords(j)}
          {needsYou(j) ? <Status kind="waiting" word="Needs you" /> : null}
        </>
      ),
    },
    {
      id: 'start',
      header: 'Start',
      cell: (j) =>
        needsYou(j) ? 'Does not start by itself' : startsAbout(j.queue_eta, readAt),
    },
    { id: 'where', header: 'Machine and runner', cell: (j) => placeWords(j) },
  ];
  return (
    <PoolBox
      title="Queue plan"
      count={rows.length}
      hint="In the order crsp will start them."
      actions={<TextLink to="/pool/queue">Open Queue Analysis</TextLink>}
      cli="crsp job list --state queued"
      tone={rows.some(needsYou) ? 'problem' : undefined}
    >
      {rows.length === 0 ? (
        <Empty title="Nothing is waiting. Every job has a slot." />
      ) : (
        <Table
          caption="Execution plan"
          columns={columns}
          rows={rows}
          rowKey={(j) => String(j.id)}
        />
      )}
    </PoolBox>
  );
}

export function RunningTable({
  running,
  title = 'Running',
}: {
  running: readonly Job[];
  title?: string;
}) {
  const now = useNow();
  const columns: Column<Job>[] = [
    {
      id: 'job',
      header: 'Job',
      cell: (j) => <TextLink to={`/pool/jobs/${j.id}`}>{j.job_name}</TextLink>,
    },
    { id: 'where', header: 'Machine and runner', cell: (j) => placeWords(j) },
    {
      id: 'state',
      header: 'State',
      cell: (j) => {
        const s = jobStatus(j);
        return <Status kind={s.kind} word={s.word} />;
      },
    },
    {
      id: 'run',
      header: 'Run timer',
      cell: (j) => {
        const s = ranSeconds(j, now);
        return s === undefined ? 'not yet' : formatDuration(Math.round(s));
      },
    },
  ];
  return (
    <PoolBox title={title} count={running.length} cli="crsp job list --state running">
      {running.length === 0 ? (
        <Empty title="No jobs running. Jobs show here when a workflow runs on the pool." />
      ) : (
        <Table
          caption="Running jobs"
          columns={columns}
          rows={running}
          rowKey={(j) => String(j.id)}
        />
      )}
    </PoolBox>
  );
}

interface LabelRow {
  label: string;
  jobs: string[];
  runners: string[];
}

function RoutingLabels({ jobs }: { jobs: readonly Job[] }) {
  const client = useClient();
  // The labels and their jobs come from the overview and show at once; the runner list (the fast list of stored
  // facts) fills the last column when it arrives, and its own failure never hides the labels (CRSP391).
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), [client]);
  const items: readonly Runner[] | undefined =
    runners.result.state === 'loading' ? undefined : runners.result.data?.items;
  const columns: Column<LabelRow>[] = [
    { id: 'label', header: 'Label', cell: (r) => r.label },
    { id: 'jobs', header: 'Jobs', cell: (r) => r.jobs.join(', ') || 'none' },
    {
      id: 'runners',
      header: 'Runner carrying it',
      cell: (r) =>
        items === undefined
          ? runners.result.state === 'failed'
            ? 'not read'
            : 'checking'
          : r.runners.join(', ') || 'none yet',
    },
  ];
  const rows = labelRows(jobs, items ?? []);
  return (
    <Section title="Routing labels in use">
      {rows.length === 0 ? (
        <Empty title="No job carries a routing label right now." />
      ) : (
        <Table
          caption="Routing labels"
          columns={columns}
          rows={rows}
          rowKey={(x) => x.label}
        />
      )}
    </Section>
  );
}

/** The labels of the jobs in the pool, the jobs that carry each, and the runners that carry it too. */
export function labelRows(jobs: readonly Job[], runners: readonly Runner[]): LabelRow[] {
  // One row for "Linux" and "linux" (GitHub ignores case); the first spelling seen is shown.
  const out = new Map<string, LabelRow>();
  for (const j of jobs)
    for (const label of j.labels) {
      const row = out.get(labelKey(label)) ?? { label, jobs: [], runners: [] };
      if (!row.jobs.includes(j.job_name)) row.jobs.push(j.job_name);
      out.set(labelKey(label), row);
    }
  for (const row of out.values())
    row.runners = runners
      .filter((r) => r.labels.some((l) => labelKey(l) === labelKey(row.label)))
      .map((r) => r.name);
  return [...out.values()].sort((a, b) => a.label.localeCompare(b.label));
}
