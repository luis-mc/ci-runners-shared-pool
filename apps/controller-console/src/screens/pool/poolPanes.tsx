// The small parts of the pool pages that read the machines and jobs (LOOK176: moved out of the old Overview).
import { Code, Message, Stack, Text, TextLink, type StatusKind } from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { machineStatus } from './poolShared';
import { mergeLabels } from './poolWords';
import { RUNNERS_PATH, runPath, runnerPath } from '../crsp/common/paths';

type Machine = Schemas['Machine'];
type Job = Schemas['Job'];

/** The names of the jobs that run on a machine, from the machine or else from the running list. */
export function jobNames(m: Machine, running: readonly Job[]): string[] {
  const jobs = m.running_jobs?.length
    ? m.running_jobs
    : running.filter((j) => j.machine_id === m.id);
  return jobs.map((j) => j.job_name);
}

/** The state line of a machine unit (Mission Control): busy while a slot runs a job, else taking jobs, else its state. */
export function unitStatus(m: Machine): { kind: StatusKind; word: string } {
  const s = machineStatus(m);
  if (s.kind !== 'ok') return s;
  return m.slots_used > 0
    ? { kind: 'running', word: 'busy' }
    : { kind: 'ok', word: 'taking jobs' };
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
            <TextLink to={runPath(t.run_id ?? 0, t.job_id)}>
              {`Open ${running.find((j) => j.id === t.job_id)?.job_name ?? 'the job'}`}
            </TextLink>
          }
        >
          {t.text}
        </Message>
      ))}
    </>
  );
}

/** The routing labels that running and waiting jobs ask for, once each, sorted. */
export function labelsInUse(jobs: readonly Pick<Job, 'labels'>[]): string[] {
  return mergeLabels(jobs.flatMap((j) => j.labels)).sort((a, b) => a.localeCompare(b));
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
        <TextLink to={one ? runnerPath(first.runner_id) : RUNNERS_PATH}>
          {one
            ? 'Look at the runner in Setup > Pool'
            : 'Look at the runners in Setup > Pool'}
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
