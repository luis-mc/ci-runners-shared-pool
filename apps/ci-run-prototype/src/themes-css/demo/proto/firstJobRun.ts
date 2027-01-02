// LOOK448 (owner #417, #418), LOOK449 (owner recording 07:41): the runs the first run's world creates have their own run and job pages. The test job
// of Turn on's Done step and the run a merged pull request starts are listed by firstJob.ts; the run store (model.ts) makes a record for each of
// them the first time its page asks, by the same id the lists show, so /runs/<id> and /runs/<id>/jobs/<id> open with their job, running or ended.
import {
  addRuntimeRecords,
  onMissingRecord,
  type JobDef,
  type RunDef,
} from '../../../model';
import { MACHINES } from '../../../fleet';
import { protoClock } from './clock';
import { repoOfId } from './build';
import {
  QUEUED_MS,
  RUNNING_MS,
  finishedTestRuns,
  testJobStarts,
  testJobsOf,
} from './firstJob';

const secs = (ms: number): number => Math.round(ms / 100) / 10;

function make(
  id: number,
  repositoryId: number,
  title: string,
  event: 'workflow_dispatch' | 'push',
  machineName: string,
  queuedAt: number,
  runSecs: number,
): void {
  const repo = repoOfId(repositoryId);
  if (!repo) return;
  const machine = MACHINES.find((m) => m.name === machineName);
  const test = event === 'workflow_dispatch';
  const job: JobDef = {
    id,
    name: test ? 'crsp test job' : 'build',
    runId: id,
    queuedAt,
    startAt: queuedAt + (test ? secs(QUEUED_MS) : 1),
    machine: machine?.id ?? '',
    labels: ['linux'],
    runner: machine ? `${machine.id}-test-1` : '',
    slot: 1,
    steps: [
      {
        name: 'Set up job',
        secs: 1,
        log: ['Current runner version: 2.330.0', 'Runner group: crsp-pool'],
      },
      {
        name: test ? 'Run crsp test job' : 'Run CI',
        secs: Math.max(1, runSecs - 2),
        log: test
          ? ['crsp: a small job of its own', 'Hello from the pool']
          : ['Run the workflow of the repository'],
      },
      { name: 'Complete job', secs: 1 },
    ],
  };
  const run: RunDef = {
    id,
    number: test ? 1 : 2,
    title,
    repo,
    branch: 'main',
    event,
    actor: test ? 'crsp' : 'luis-mc',
    attempt: 1,
    attempts: 1,
    workflow: test ? 'crsp test job' : 'CI',
    workflowFile: test ? '.github/workflows/crsp-test.yml' : '.github/workflows/ci.yml',
    sha: '0000000000000000000000000000000000c5f424',
    jobs: [id],
    artifacts: [],
  };
  addRuntimeRecords(run, job);
}

/** Makes the run and job of this id when the first run's world has one (a test job, running or passed, or a merged pull request's run). */
export function registerFirstRunRecord(id: number): void {
  const t = protoClock.t;
  const start = testJobStarts().find((j) => j.id === id);
  if (start) {
    const j = testJobsOf().find((x) => x.job_id === id);
    make(
      id,
      start.repositoryId,
      'crsp test job',
      'workflow_dispatch',
      j?.machine ?? '',
      start.simT,
      secs(RUNNING_MS - QUEUED_MS),
    );
    return;
  }
  const r = finishedTestRuns().find((x) => x.id === id);
  if (!r) return;
  const end = t - r.endedAgo;
  make(
    id,
    r.repository_id,
    r.title,
    r.trigger,
    r.machine,
    end - r.seconds - (r.trigger === 'push' ? 1 : secs(QUEUED_MS)),
    r.seconds,
  );
}

onMissingRecord(registerFirstRunRecord);
