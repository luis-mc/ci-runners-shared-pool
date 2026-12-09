// CRSP733 WP-B: the "More" section of the job page. Every console feature of the job page that the prototype's page has no
// place for stays here, the same parts as before (owner, Q2): why it waits and its one next action, the job card (machine
// ready in, waited in line, ran, start to end, size), where the step times come from, CPU and memory with peak and p95, and
// the debug session with its timer and Extend. Opened only when the person asks.
import { Button, FactGrid, Message, Stack, Text, formatDuration } from '@snap/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Schemas } from '../../../../api/api';
import { ResourcesPane, StepsSource, runsOnWords } from '../../../insights/JobInsights';
import { DebugCard } from '../../../jobs/DebugCard';
import { WhyItWaits, waitAction } from '../../../jobs/WhyItWaits';
import { sizeOf } from '../../../jobs/jobWords';
import { ranSeconds, waitedSeconds } from '../../../jobs/words';

type JobDetail = Schemas['JobDetail'];

const dur = (s: number | undefined): string =>
  s === undefined ? 'Not started' : formatDuration(Math.round(s));

/** The facts of the job card: where it ran and how long each part took. Not started is said, never left blank. */
function cardFacts(j: JobDetail, now: number) {
  const started = j.state !== 'queued' && j.started_at !== undefined;
  const size = sizeOf(j.labels);
  const ready =
    j.slot_at && j.started_at
      ? Math.max(0, (Date.parse(j.started_at) - Date.parse(j.slot_at)) / 1000)
      : undefined;
  const total =
    started && j.queued_at
      ? Math.max(
          0,
          ((j.completed_at ? Date.parse(j.completed_at) : now) -
            Date.parse(j.queued_at)) /
            1000,
        )
      : undefined;
  return [
    {
      name: 'Runs on',
      value: `${runsOnWords(j)}${size ? `, ${size.label} (${size.cpus} CPU, ${size.gb} GB)` : ''}`,
    },
    { name: 'Machine ready in', value: started ? dur(ready) : 'Not started' },
    {
      name: 'Waited in line',
      value: j.result === 'skipped' ? 'Not queued' : dur(waitedSeconds(j, now)),
    },
    { name: 'Ran', value: started ? dur(ranSeconds(j, now)) : 'Not started' },
    { name: 'Start to end', value: started ? dur(total) : 'Not started' },
  ];
}

export function JobMore({ job }: { job: JobDetail }) {
  const now = Date.now();
  const navigate = useNavigate();
  const [said, setSaid] = useState('');
  const waiting = job.state === 'queued' && job.wait_reason !== undefined;
  const notQueued = job.state === 'queued' && !waiting && (job.needs?.length ?? 0) > 0;
  const ranNothing = job.state === 'queued' || job.result === 'skipped';
  const url = job.html_url?.startsWith('https://') ? job.html_url : undefined;
  const next = waiting
    ? waitAction(job, url, setSaid, (to) => void navigate(to))
    : undefined;
  return (
    <Stack>
      {waiting ? (
        <Stack>
          <WhyItWaits job={job} />
          {next ? (
            <Text>
              <Button onPress={next.press}>{next.label}</Button> {said}
            </Text>
          ) : null}
        </Stack>
      ) : null}
      {notQueued ? (
        <Message tone="note">
          Not queued yet. It queues when {(job.needs ?? []).join(' and ')} finish.
        </Message>
      ) : null}
      <FactGrid items={cardFacts(job, now)} />
      <StepsSource j={job} />
      {ranNothing || !job.runner ? null : <ResourcesPane jobId={job.id} />}
      {ranNothing ? null : <DebugCard jobId={job.id} />}
    </Stack>
  );
}
