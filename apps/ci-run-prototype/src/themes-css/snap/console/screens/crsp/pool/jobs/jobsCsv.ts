// CRSP732 (WP-A): the CSV of Jobs history, the columns of the old History page (CRSP165) so the file does not change:
// when, repository, job, branch, run, result, machine, labels, waited s, took s. Text that starts like a formula is made
// harmless by csvFile (UX-39). The file holds every job that matches the filters (the export reads every page).
import type { ExportedFile } from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { csvFile } from '../../../jobs/csv';

type Job = Schemas['Job'];

export const JOBS_CSV_HEAD = [
  'when',
  'repository',
  'job',
  'branch',
  'run',
  'result',
  'machine',
  'labels',
  'waited s',
  'took s',
] as const;

const resultWord = (j: Job): string =>
  j.result === 'success'
    ? 'passed'
    : j.result === 'cancelled'
      ? 'cancelled'
      : j.result === 'timed_out'
        ? 'timed out'
        : 'failed';

const waitedOf = (j: Job): number =>
  (j.github_wait_seconds ?? 0) + (j.slot_wait_seconds ?? 0);

export function jobsCsv(rows: readonly Job[]): ExportedFile {
  const file = csvFile(
    'crsp-job-history.csv',
    JOBS_CSV_HEAD,
    rows.map((j) => [
      j.completed_at ?? j.created_at ?? '',
      j.repository,
      j.job_name,
      j.branch ?? '',
      j.run_id,
      resultWord(j),
      j.runner_name ?? j.machine_id ?? '',
      j.labels.join(', '),
      waitedOf(j),
      j.run_seconds ?? 0,
    ]),
  );
  return { blob: file.blob };
}
