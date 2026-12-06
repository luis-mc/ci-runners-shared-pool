// The "CPU and memory" pane of the job page (port LOOK179, prototype runs7 `Resources`): one chart of CPU and memory
// over the run with a note where each step starts, a line that says whether the size fits, and the label to use when
// it does not. Folded; open when the size does not fit. The controller measures no disk yet, so the pane says CPU and memory.
import { CodeBlock, Message, Pane, Text, TrendChart } from '@crsp/ui';
import { Load } from '../common';
import type { Schemas } from '../../api/api';
import { useJobResources } from '../insights/api';
import { betterSize, sizeOf } from './jobWords';

type JobDetail = Schemas['JobDetail'];
const GB = 1_000_000_000;

const pct = (n: number, of: number): number => Math.round((n / of) * 100);

export function JobResources({ job }: { job: JobDetail }) {
  const { result, reload } = useJobResources(job.id);
  return (
    <Load result={result} what="the size of this job" reload={reload}>
      {(r) => <ResourcesBody job={job} r={r} />}
    </Load>
  );
}

function ResourcesBody({ job, r }: { job: JobDetail; r: Schemas['JobResources'] }) {
  if (r.samples.length === 0)
    return (
      <Pane title="Size of this job" fold={{ summary: 'Measured while the job runs' }}>
        <Text tone="muted">
          {r.unknown_reason ?? 'Nothing was measured for this job.'}
        </Text>
      </Pane>
    );
  const size = sizeOf(job.labels);
  const cpuPeak = r.cpu_peak_cores ?? Math.max(...r.samples.map((s) => s.cpu_cores));
  const memPeak =
    (r.memory_peak_bytes ?? Math.max(...r.samples.map((s) => s.memory_bytes))) / GB;
  const cpuPct = size ? pct(cpuPeak, size.cpus) : undefined;
  const memPct = size ? pct(memPeak, size.gb) : undefined;
  const better =
    size && cpuPct !== undefined && memPct !== undefined
      ? betterSize(size, cpuPct, memPct)
      : undefined;
  const marks = job.steps
    .filter((s) => s.started_at && !/^(Set up job|Complete job|Post )/.test(s.name))
    .map((s) => ({
      at: Date.parse(s.started_at as string),
      text: `Step ${s.number} starts: ${s.name}`,
    }));
  const noted = new Map<string, string>();
  for (const m of marks) {
    const near = r.samples.reduce((best, s) =>
      Math.abs(Date.parse(s.at) - m.at) < Math.abs(Date.parse(best.at) - m.at) ? s : best,
    );
    noted.set(near.at, noted.has(near.at) ? `${noted.get(near.at)}; ${m.text}` : m.text);
  }
  const point = (s: Schemas['ResourceSample'], y: number) => ({
    x: Date.parse(s.at),
    y,
    ...(noted.has(s.at) ? { note: noted.get(s.at) as string } : {}),
  });
  const series = size
    ? [
        {
          id: 'cpu',
          label: `CPU (of ${size.cpus})`,
          points: r.samples.map((s) => point(s, pct(s.cpu_cores, size.cpus))),
        },
        {
          id: 'mem',
          label: `Memory (of ${size.gb} GB)`,
          points: r.samples.map((s) => point(s, pct(s.memory_bytes / GB, size.gb))),
        },
      ]
    : [
        {
          id: 'cpu',
          label: 'CPU cores',
          points: r.samples.map((s) => point(s, s.cpu_cores)),
        },
        {
          id: 'mem',
          label: 'Memory in GB',
          points: r.samples.map((s) => point(s, s.memory_bytes / GB)),
        },
      ];
  const summary = size
    ? `Peak CPU ${cpuPct}%, memory ${memPeak.toFixed(1)} of ${size.gb} GB on ${size.label}${better ? `. Fits ${better.to.label} better.` : '. The size fits.'}`
    : `Peak CPU ${cpuPeak.toFixed(1)} cores, memory ${memPeak.toFixed(1)} GB`;
  return (
    <Pane title="Size of this job" fold={{ summary, open: Boolean(better) }}>
      <TrendChart
        label={`CPU and memory of ${job.job_name} over the run, with the start of each step`}
        unit={size ? 'percent' : 'count'}
        series={series}
        emptyText="Nothing was measured."
      />
      {marks.length ? (
        <Text tone="muted">
          Steps on the chart: {marks.map((m) => m.text.replace(' starts', '')).join(', ')}
          .
        </Text>
      ) : null}
      {better && size ? (
        <>
          <Message tone="note">
            {better.why === 'big'
              ? `This job used at most ${cpuPct}% of ${size.cpus} CPUs and ${memPeak.toFixed(1)} of ${size.gb} GB. It is too big for its size.`
              : `This job reached ${Math.max(cpuPct ?? 0, memPct ?? 0)}% of its ${size.label} machine. It is too small and may slow down or run out of memory.`}{' '}
            Switch the label to crsp-{better.to.label} ({better.to.cpus} CPU,{' '}
            {better.to.gb} GB) in the workflow file:
          </Message>
          <CodeBlock
            label="Runner label to use"
            text={`runs-on: [self-hosted, crsp-${better.to.label}]`}
          />
        </>
      ) : size ? (
        <Message tone="done">
          The size fits: peak CPU {cpuPct}%, memory {memPct}% of {size.gb} GB.
        </Message>
      ) : null}
    </Pane>
  );
}
