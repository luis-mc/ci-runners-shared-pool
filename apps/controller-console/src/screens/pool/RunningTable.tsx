// The table of the jobs that run, with the machine and runner each holds (Analytics > Queue analysis).
import {
  Empty,
  Section,
  Status,
  Table,
  TextLink,
  formatDuration,
  useNow,
  type Column,
} from '@crsp/ui';
import { jobStatus, ranSeconds, type Job } from '../jobs/words';
import { placeWords } from './poolWords';
import { runPath } from '../crsp/common/paths';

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
      cell: (j) => <TextLink to={runPath(j.run_id, j.id)}>{j.job_name}</TextLink>,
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
    <Section title={title} count={running.length}>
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
    </Section>
  );
}
