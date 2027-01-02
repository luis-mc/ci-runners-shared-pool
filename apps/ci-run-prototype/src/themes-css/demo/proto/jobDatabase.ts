// CRSP964: a repository whose CI needs Postgres. crsp finds it in the workflow files, offers it once, and the job gets
// DATABASE_URL and the PG variables with no step. Demo data only: the endpoints do not exist in the contract.
import type { Mock } from '../fixtures';
import { repoOfId } from './build';

export type DbState = 'found' | 'on' | 'not_needed' | 'none';
export interface JobDatabase {
  full_name: string;
  state: DbState;
  /** Where crsp saw the need: file, job and the line of the workflow. Empty when no job asks. */
  evidence: { file: string; job: string; text: string }[];
}

const EVIDENCE: Record<string, JobDatabase['evidence']> = {
  'build-server': [
    { file: 'build.yml', job: 'tests', text: 'services: postgres:16' },
    { file: 'build.yml', job: 'tests', text: 'env: DATABASE_URL' },
  ],
  'comics-organizer': [
    { file: 'ci.yml', job: 'test', text: 'env: PGHOST, PGUSER, PGPASSWORD' },
  ],
  moobable: [{ file: 'ci.yml', job: 'web E2E', text: 'services: postgres:16' }],
  padevia: [{ file: 'ci.yml', job: 'test', text: 'env: DATABASE_URL' }],
};
const START: Record<string, DbState> = {
  'build-server': 'found',
  'comics-organizer': 'found',
  moobable: 'on',
  padevia: 'not_needed',
};
const chosen = new Map<string, DbState>();
const short = (full: string) => full.split('/').pop() ?? full;

export function jobDatabaseOf(full: string): JobDatabase {
  const name = short(full);
  const evidence = EVIDENCE[name] ?? [];
  return { full_name: full, state: chosen.get(name) ?? START[name] ?? 'none', evidence };
}
export function setJobDatabase(full: string, state: DbState): void {
  chosen.set(short(full), state);
}
/** The repositories Doctor speaks about: on the pool, with a need (demo data). */
export const DOCTOR_DB_REPOS = ['comics-organizer', 'moobable'] as const;

export function installJobDatabase(mock: Mock): void {
  mock
    .on(
      'GET',
      '/api/v1/repositories/:id/job-database',
      (_c: unknown, p: Record<string, string>) =>
        jobDatabaseOf(repoOfId(Number(p.id)) ?? ''),
    )
    .on(
      'POST',
      '/api/v1/repositories/:id/job-database',
      (c: { body?: { state?: DbState } }, p: Record<string, string>) => {
        const full = repoOfId(Number(p.id)) ?? '';
        if (c.body?.state) setJobDatabase(full, c.body.state);
        return jobDatabaseOf(full);
      },
    );
}
