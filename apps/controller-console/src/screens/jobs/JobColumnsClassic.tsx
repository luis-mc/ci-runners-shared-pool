// The jobs list of the Classic layout (LOOK90): one compact row per job as the approved prototype draws it, Job (name,
// repository, run), Status, Machine, Start, Why. Opt-in through the layout's `listsJobs` seam; every other layout keeps
// `jobColumns`. The words are the console's own (the start range, the wait reason).
import { Status, TextLink, formatDateTime, type Column } from '@crsp/ui';
import { jobStatus, startRange, waitShort, waitWords, type Job } from './words';

export function classicJobColumns(): Column<Job>[] {
  return [
    {
      id: 'job',
      header: 'Job',
      cell: (j) => (
        <>
          <TextLink to={`/pool/jobs/${j.id}`}>{j.job_name}</TextLink> {j.repository} #
          {j.run_id}
        </>
      ),
      title: (j) => `${j.job_name} ${j.repository} #${j.run_id}`,
      sort: (j) => j.job_name,
      kind: 'grow',
      grow: 3,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (j) => {
        const s = jobStatus(j);
        const starting = j.state === 'running' && !j.started_at;
        return <Status kind={s.kind} word={starting ? 'starting' : s.word} />;
      },
      sort: (j) => jobStatus(j).word,
    },
    {
      id: 'machine',
      header: 'Machine',
      cell: (j) => j.runner?.machine_name ?? '–',
      sort: (j) => j.runner?.machine_name ?? '',
      secondary: true,
    },
    {
      id: 'start',
      header: 'Start',
      cell: (j) => {
        if (j.state === 'queued')
          return j.queue_eta ? startRange(j.queue_eta) : 'not known';
        if (j.state === 'running')
          return j.started_at
            ? `since ${formatDateTime(Date.parse(j.started_at))}`
            : 'not known';
        return j.completed_at
          ? `finished ${formatDateTime(Date.parse(j.completed_at))}`
          : 'not known';
      },
      sort: (j) => j.completed_at ?? j.started_at ?? j.queue_eta?.p50 ?? 0,
      secondary: true,
    },
    {
      id: 'why',
      header: 'Why',
      cell: () => null,
      kind: 'grow',
      long: (j) =>
        j.state === 'queued' ? { full: waitWords(j), short: waitShort(j) } : null,
      secondary: true,
    },
  ];
}
