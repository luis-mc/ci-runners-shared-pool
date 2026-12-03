// The parts of the Overview that LOOK61 builds as the approved LOOK54 prototype shows them (design system UX-10,
// UX-52, UX-58): a machine card in cores and GiB, the timer alert, Next to start and Routing labels. The page passes
// data; every drawing is a shared part of @crsp/ui.
import {
  Card,
  Cluster,
  Code,
  Facts,
  LevelBar,
  Message,
  MeterList,
  Stack,
  Status,
  SegMeter,
  Tag,
  Text,
  TextLink,
  formatPercent,
  useMachineCardForm,
  type StatusKind,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { machineStatus } from './Overview';
import { mergeLabels, startsAbout } from '../pool/poolWords';

type Machine = Schemas['Machine'];
type Job = Schemas['Job'];

const GIB = 1024 ** 3;
const gib = (n: number): string => String(Math.round(n * 10) / 10);

/** What the card measures against: the pool size the owner set (machines R5.58), else what the machine has. */
export function cardSize(m: Pick<Machine, 'facts' | 'settings'>): {
  cpus: number | undefined;
  gib: number | undefined;
} {
  const poolCpus = m.settings?.pool_cpus ?? 0;
  const poolGib = m.settings?.pool_memory_gib ?? 0;
  if (poolCpus > 0 && poolGib > 0) return { cpus: poolCpus, gib: poolGib };
  const mem = m.facts?.memory_bytes;
  return { cpus: m.facts?.threads ?? m.facts?.cores, gib: mem ? mem / GIB : undefined };
}

/** "6 CPU / 9 GiB": the pool size when set, else what the machine has; nothing when neither is known. */
export function sizeWords(m: Pick<Machine, 'facts' | 'settings'>): string | undefined {
  const { cpus, gib: mem } = cardSize(m);
  if (!cpus || !mem) return undefined;
  return `${cpus} CPU / ${gib(mem)} GiB`;
}

/** The names of the jobs that run on a machine, from the machine or else from the running list. */
export function jobNames(m: Machine, running: readonly Job[]): string[] {
  const jobs = m.running_jobs?.length
    ? m.running_jobs
    : running.filter((j) => j.machine_id === m.id);
  return jobs.map((j) => j.job_name);
}

/** CPU and Memory in cores and GiB: what the jobs use now, of the card's size (`cardSize`). Without a size, as percent. */
export function MachineSizeBars({
  m,
  unit = false,
  seg = false,
}: {
  m: Machine;
  unit?: boolean;
  /** The Terminal card (LOOK93): segment meters with the label in their words, as the prototype draws them. */
  seg?: boolean;
}) {
  const { cpus, gib: totalGib } = cardSize(m);
  const cpu = m.load?.cpu_pct;
  const memPct = m.load?.memory_pct;
  if (seg) {
    const known = (v: number | undefined) => m.online && v !== undefined;
    const cpuText = !known(cpu)
      ? 'not known'
      : cpus
        ? `${gib(((cpu ?? 0) / 100) * cpus)} of ${cpus}`
        : formatPercent(cpu ?? 0);
    const memText = !known(memPct)
      ? 'not known'
      : totalGib
        ? `${gib(((memPct ?? 0) / 100) * totalGib)} of ${gib(totalGib)} GiB`
        : formatPercent(memPct ?? 0);
    return (
      <>
        <SegMeter
          label="CPU"
          value={known(cpu) ? (cpu ?? 0) : 0}
          text={`CPU ${cpuText}`}
        />
        <SegMeter
          label="Memory"
          value={known(memPct) ? (memPct ?? 0) : 0}
          text={`Memory ${memText}`}
        />
      </>
    );
  }
  return (
    <MeterList>
      {unit ? (
        <LevelBar
          label="Load"
          value={m.online ? (cpu ?? 0) : 0}
          max={100}
          budget={m.settings.budget_cpu_pct}
          text={cpu === undefined || !m.online ? formatPercent(0) : formatPercent(cpu)}
        />
      ) : null}
      {cpus && cpu !== undefined ? (
        <LevelBar
          label="CPU"
          value={(cpu / 100) * cpus}
          max={cpus}
          text={`${gib((cpu / 100) * cpus)} of ${cpus}`}
        />
      ) : (
        <LevelBar
          label="CPU"
          value={cpu ?? 0}
          max={100}
          text={cpu === undefined ? 'not known' : formatPercent(cpu)}
        />
      )}
      {totalGib && memPct !== undefined ? (
        <LevelBar
          label="Memory"
          value={(memPct / 100) * totalGib}
          max={totalGib}
          text={`${gib((memPct / 100) * totalGib)} of ${gib(totalGib)} GiB`}
        />
      ) : (
        <LevelBar
          label="Memory"
          value={memPct ?? 0}
          max={100}
          text={memPct === undefined ? 'not known' : formatPercent(memPct)}
        />
      )}
      {unit ? (
        <LevelBar
          label="Slots"
          value={m.slots_used}
          max={Math.max(1, m.settings.job_slots)}
          segments={Math.min(20, Math.max(3, m.settings.job_slots))}
          text={`${m.slots_used} of ${m.settings.job_slots}`}
        />
      ) : null}
    </MeterList>
  );
}

/** The state line of a machine unit (Mission Control): busy while a slot runs a job, else taking jobs, else its state. */
export function unitStatus(m: Machine): { kind: StatusKind; word: string } {
  const s = machineStatus(m);
  if (s.kind !== 'ok') return s;
  return m.slots_used > 0
    ? { kind: 'running', word: 'busy' }
    : { kind: 'ok', word: 'taking jobs' };
}

/** A machine card of the Overview: pool size in the title, CPU and Memory in cores and GiB, the running job names and a link to Pool > Machines. */
export function OverviewMachineCard({
  m,
  running,
}: {
  m: Machine;
  running: readonly Job[];
}) {
  const s = machineStatus(m);
  const size = sizeWords(m);
  const names = jobNames(m, running);
  // Mission Control (CRSP509) draws every machine as a unit: its state always, then Load against its budget and slots.
  const cardForm = useMachineCardForm();
  const unit = cardForm === 'unit';
  const cpu = m.load?.cpu_known ? m.load.cpu_pct : undefined;
  const u = unitStatus(m);
  if (cardForm === 'terminal')
    return (
      <Card
        title={size ? `${m.name} ${size}` : m.name}
        machine
        to={`/pool/machines/${m.id}`}
      >
        {s.kind === 'ok' ? null : <Status kind={s.kind} word={s.word} />}
        <MachineSizeBars m={m} seg />
        {/* The prototype's line of job names stays when no job runs, an empty line the card's rows count. */}
        <Text>{names.join(', ')}</Text>
        <Text tone="muted">
          <TextLink to={`/pool/machines/${m.id}`}>Open in Pool &gt; Machines</TextLink>
        </Text>
      </Card>
    );
  const over = unit && m.online && cpu !== undefined && cpu > m.settings.budget_cpu_pct;
  return (
    <Card
      title={size ? `${m.name} ${size}` : m.name}
      machine
      to={`/pool/machines/${m.id}`}
    >
      <Stack gap="tight">
        {unit ? (
          <Cluster>
            <Status kind={u.kind} word={u.word} />
            {over ? <Status kind="failed" word="over its load budget" /> : null}
          </Cluster>
        ) : s.kind === 'ok' ? null : (
          <Status kind={s.kind} word={s.word} />
        )}
        <MachineSizeBars m={m} unit={unit} />
        {names.length > 0 ? <Text tone="muted">{names.join(', ')}</Text> : null}
        <Text>
          <TextLink to={`/pool/machines/${m.id}`}>Open in Pool &gt; Machines</TextLink>
        </Text>
      </Stack>
    </Card>
  );
}

/** The timer alert: a running job whose job timer ran out and is stopping (scheduling R5.100). */
export function TimerAlert({ running }: { running: readonly Job[] }) {
  const client = useClient();
  const [timers, setTimers] = useState<Schemas['JobTimer'][]>([]);
  // Only a job in its grace carries a timer deadline: ask about those, not about every running job (audit R3-10).
  const key = running
    .filter((j) => j.timer_deadline)
    .map((j) => j.id)
    .join(',');
  useEffect(() => {
    let on = true;
    const ids = key ? key.split(',').map(Number) : [];
    void Promise.all(
      ids.map((id) =>
        unwrap(
          client.GET('/api/v1/jobs/{jobId}/timer', { params: { path: { jobId: id } } }),
        ).catch(() => undefined),
      ),
    ).then((all) => {
      if (on)
        setTimers(all.filter((t): t is Schemas['JobTimer'] => t?.state === 'grace'));
    });
    return () => {
      on = false;
    };
  }, [client, key]);
  return (
    <>
      {timers.map((t) => (
        <Message
          key={t.job_id}
          tone="problem"
          action={
            <TextLink to={`/pool/jobs/${t.job_id}`}>
              {`Open ${running.find((j) => j.id === t.job_id)?.job_name ?? 'the job'} in Pool > Jobs`}
            </TextLink>
          }
        >
          {t.text}
        </Message>
      ))}
    </>
  );
}

const STARTS: Record<string, { kind: StatusKind; word: string }> = {
  repository_parallel_limit: { kind: 'waiting', word: 'Behind another job' },
  free_slot: { kind: 'waiting', word: 'Waiting for room' },
  load_over_budget: { kind: 'waiting', word: 'Waiting for room' },
  over_memory: { kind: 'waiting', word: 'Waiting for room' },
  no_runner_with_labels: { kind: 'failed', word: 'No runner fits' },
  machine_drained: { kind: 'failed', word: 'Machine not taking jobs' },
};

/** One word for why a queued job is not running yet. */
export function startWord(j: Pick<Job, 'wait_reason'>): {
  kind: StatusKind;
  word: string;
} {
  return (j.wait_reason && STARTS[j.wait_reason]) || { kind: 'waiting', word: 'Waiting' };
}

const NEXT_SHOWN = 3;

/** Next to start: the first jobs of the queue in the order crsp starts them, with the clock time of each. */
export function NextToStart({
  queued,
  count,
  readAt,
}: {
  queued: readonly Job[];
  count: number;
  readAt: number;
}) {
  const rows = [...queued]
    .sort((a, b) => (a.queue_position ?? 1e9) - (b.queue_position ?? 1e9))
    .slice(0, NEXT_SHOWN);
  // Terminal (LOOK93): each job is a row of facts, the name and then its state and start, as the prototype draws it.
  if (useMachineCardForm() === 'terminal')
    return (
      <Card title="Next to start" count={count}>
        {rows.length === 0 ? <Text tone="muted">No job is waiting.</Text> : null}
        {rows.length > 0 ? (
          <Facts
            items={rows.map((j) => {
              const w = startWord(j);
              return {
                name: `${j.job_name} #${j.id}`,
                help: j.job_name,
                value: (
                  <>
                    <Status kind={w.kind} word={w.word} />{' '}
                    {startsAbout(j.queue_eta, readAt).toLowerCase()}
                  </>
                ),
              };
            })}
          />
        ) : null}
        <Text tone="muted">
          <TextLink to="/pool/queue">
            {`See the whole plan in Pool > Queue Analysis (${count})`}
          </TextLink>
        </Text>
      </Card>
    );
  return (
    <Card title="Next to start" count={count}>
      <Stack gap="tight">
        {rows.length === 0 ? <Text tone="muted">No job is waiting.</Text> : null}
        {rows.map((j) => {
          const w = startWord(j);
          return (
            <Cluster key={j.id}>
              <Text>
                <Code>{j.job_name}</Code> <Status kind={w.kind} word={w.word} />
              </Text>
              <Text tone="muted">{startsAbout(j.queue_eta, readAt).toLowerCase()}</Text>
            </Cluster>
          );
        })}
        <Text>
          <TextLink to="/pool/queue">
            {`See the whole plan in Pool > Queue Analysis (${count})`}
          </TextLink>
        </Text>
      </Stack>
    </Card>
  );
}

const LABELS_SHOWN = 5;

/** The routing labels that running and waiting jobs ask for, once each, sorted. */
export function labelsInUse(jobs: readonly Pick<Job, 'labels'>[]): string[] {
  return mergeLabels(jobs.flatMap((j) => j.labels)).sort((a, b) => a.localeCompare(b));
}

/** Routing labels: the first labels in use, as tags, and the way to all of them. */
export function RoutingLabelsPane({ jobs }: { jobs: readonly Job[] }) {
  const all = labelsInUse(jobs);
  return (
    <Card title="Routing labels">
      <Stack gap="tight">
        {all.length === 0 ? (
          <Text tone="muted">No job carries a routing label right now.</Text>
        ) : (
          <Cluster gap="tight">
            {all.slice(0, LABELS_SHOWN).map((l) => (
              <Tag key={l}>{l}</Tag>
            ))}
          </Cluster>
        )}
        <Text>
          <TextLink to="/pool">{`See all ${all.length} labels in Pool > Overview`}</TextLink>
        </Text>
      </Stack>
    </Card>
  );
}

type Untracked = Schemas['UntrackedBusyRunner'];

/** The words for the busy runners whose job the pool does not track (OPS100): one line for each runner. */
export function untrackedWords(r: Untracked): string {
  const where = r.repository ? ` for ${r.repository}` : ', job not known yet';
  return `${r.runner_name} on ${r.machine_name}${where}`;
}

/**
 * A busy runner holds a job that Running, Starting and Queued do not count (OPS100): a job of a repository the pool
 * does not serve, or one the pool has not heard of yet. The Overview says so and links to the runner to look at.
 */
export function UntrackedBusyNotice({ runners }: { runners: readonly Untracked[] }) {
  if (runners.length === 0) return null;
  const one = runners.length === 1;
  const first = runners[0]!;
  return (
    <Message
      tone="needs-you"
      action={
        <TextLink to={one ? `/setup/runners/${first.runner_id}` : '/setup/runners'}>
          {one
            ? 'Look at the runner in Setup > Runners'
            : 'Look at the runners in Setup > Runners'}
        </TextLink>
      }
    >
      <Stack gap="tight">
        <Text>
          {one
            ? 'A busy runner runs a job the pool does not track.'
            : `${runners.length} busy runners run jobs the pool does not track.`}{' '}
          The job is not in Running, Starting or Queued: it is of a repository the pool
          does not serve, or the pool has not heard of it yet.
        </Text>
        {runners.map((r) => (
          <Text key={r.runner_id}>
            <Code>{untrackedWords(r)}</Code>
          </Text>
        ))}
      </Stack>
    </Message>
  );
}
