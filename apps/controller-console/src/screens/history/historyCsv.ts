// LOOK165: the CSV of Pool > History, the columns of the prototype (history6.tsx): when, repository, job, branch, run,
// result, machine, labels, waited s, took s. Text that starts like a formula is made harmless by csvFile (UX-39).
import type { ExportedFile } from '@crsp/ui';
import { csvFile } from '../jobs/csv';
import { resultOf, waitedOf, whenOf, type Job } from './historyWords';

export const HISTORY_CSV_HEAD = [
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

export function historyCsv(rows: readonly Job[], now: Date = new Date()): ExportedFile {
  const file = csvFile(
    'crsp-job-history.csv',
    HISTORY_CSV_HEAD,
    rows.map((j) => [
      whenOf(j, now),
      j.repository,
      j.job_name,
      j.branch,
      j.run_id,
      resultOf(j),
      j.runner_name ?? j.machine_id,
      j.labels.join(', '),
      waitedOf(j),
      j.run_seconds ?? 0,
    ]),
  );
  return { blob: file.blob };
}
