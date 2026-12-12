import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { jobFacts, jobLineFacts } from './facts';
import { FailureGroup } from './failureDetail';
import { useDismissedFailure } from './failure';
import { doneStateDef, FRAME_WORDS, liveStateDef, stateDef } from './listParts';
import { jobDefOf, jobItemOf } from './model/map';
import {
  JOBS_TIMELINE,
  JOBS_HISTORY,
  POOL_BOARD,
  POOL_HISTORY,
  POOL_MAP,
  POOL_RADAR,
  POOL_TIMELINE,
} from './paths';
import { RUN_WORDS } from './runPageWords';
import { TAB_WORDS, TOP_WORDS, WORDS } from './words';

const job = (over: Record<string, unknown> = {}) =>
  ({
    id: 7,
    repository: 'o/r',
    run_id: 3,
    run_attempt: 1,
    github_job_id: 70,
    job_name: 'build',
    state: 'completed',
    result: 'success',
    labels: ['self-hosted', 'linux'],
    needs: ['lint', 'unit'],
    run_seconds: 90,
    started_at: '2026-12-01T10:00:00Z',
    completed_at: '2026-12-01T10:01:30Z',
    ...over,
  }) as never;

describe('model map: needs', () => {
  it('copies the needed jobs as a list and as text', () => {
    const d = jobDefOf(job());
    expect(d.needs).toEqual(['lint', 'unit']);
    expect(d.needsText).toBe('lint, unit');
  });
  it('leaves needs undefined when the job needs nothing', () => {
    expect(jobDefOf(job({ needs: [] })).needs).toBeUndefined();
    expect(jobDefOf(job({ needs: undefined })).needs).toBeUndefined();
  });
});

describe('paths: Pool tabs for Release B', () => {
  it('names the addresses and keeps the old lists', () => {
    expect([POOL_TIMELINE, POOL_BOARD, POOL_HISTORY, POOL_RADAR, POOL_MAP]).toEqual([
      '/pool/timeline',
      '/pool/board',
      '/pool/history',
      '/pool/radar',
      '/pool/map',
    ]);
    expect(JOBS_TIMELINE).toBe('/pool/timeline?show=jobs');
    expect(JOBS_HISTORY).toBe('/jobs/history');
  });
});

describe('state filters', () => {
  it('stateDef puts the all count in the label', () => {
    const d = stateDef('running', 5, [{ value: 'running', label: 'Running', count: 2 }]);
    expect(d).toMatchObject({
      id: 'state',
      kind: 'chips',
      allLabel: 'All 5',
      value: 'running',
    });
    expect(d.options).toEqual([{ value: 'running', label: 'Running', count: 2 }]);
  });
  it('liveStateDef offers running, waiting and failed', () => {
    const d = liveStateDef('', { all: 6, running: 1, waiting: 2, failed: 3 });
    expect(d.options?.map((o) => [o.value, o.count])).toEqual([
      ['running', 1],
      ['waiting', 2],
      ['failed', 3],
    ]);
  });
  it('doneStateDef counts results and adds Timed out for jobs only', () => {
    const rows = [{ state: 'passed' }, { state: 'passed' }, { state: 'timed out' }];
    const runs = doneStateDef('', rows, false);
    const jobs = doneStateDef('', rows, true);
    expect(runs.options?.map((o) => o.value)).toEqual(['passed', 'failed', 'cancelled']);
    expect(jobs.options?.map((o) => o.value)).toContain('timed out');
    expect(jobs.options?.find((o) => o.value === 'passed')?.count).toBe(2);
    expect(jobs.allLabel).toBe('All 3');
  });
  it('FRAME_WORDS come from the words', () => {
    expect(FRAME_WORDS.enter).toBe(WORDS.fullScreen);
    expect(FRAME_WORDS.exit).toBe(WORDS.exitFullScreen);
  });
});

describe('words added from the snapshot', () => {
  it('has the new keys and keeps the existing ones', () => {
    expect(WORDS.boardRunning).toBe('Running');
    expect(WORDS.flowAfter).toBe('after');
    expect(WORDS.resultUnknown).toBe('result not known yet');
    expect(TAB_WORDS.showJobs).toBe('Jobs');
    expect(TAB_WORDS.steps).toBe('Steps');
    expect(TOP_WORDS.done).toBe('done');
    expect(RUN_WORDS.failures).toBe('Failures');
    expect(RUN_WORDS.checksOfCommit).toBe('Checks of this commit');
    expect(RUN_WORDS.stepOf(2, 5, 'Build')).toBe('Step 2 of 5, Build');
    expect(RUN_WORDS.stepOf(2, 0, 'Build')).toBe('Step 2, Build');
    expect(RUN_WORDS.annotationCounts(1, 2)).toBe('1 error, 2 warnings');
    expect(RUN_WORDS.notQueued(['a', 'b'])).toBe(
      'Not queued yet. It queues when a and b finish.',
    );
    expect(RUN_WORDS.needsLabels(['linux'])).toBe('It needs: self-hosted, linux.');
  });
});

describe('jobLineFacts', () => {
  const now = Date.parse('2026-12-01T10:05:00Z') / 1000;
  it('says the result with its time, then where and labels', () => {
    const view = jobItemOf(job({ runner_name: 'pool-1', machine_id: 'm1' }), now).view;
    const names = jobLineFacts(view).map((f) => f.name);
    expect(names[0]).toBe(WORDS.result);
    expect(jobLineFacts(view).length).toBeLessThanOrEqual(jobFacts(view, 'page').length);
  });
  it('leaves out the labels of a job that has not run', () => {
    const view = jobItemOf(
      job({
        state: 'queued',
        result: undefined,
        completed_at: undefined,
        started_at: undefined,
      }),
      now,
    ).view;
    expect(jobLineFacts(view).map((f) => f.name)).not.toContain('Runner labels');
  });
});

describe('useDismissedFailure', () => {
  it('stays dismissed for this session, per key', () => {
    window.sessionStorage.clear();
    const a = renderHook(() => useDismissedFailure('run:1'));
    expect(a.result.current[0]).toBe(false);
    act(() => a.result.current[1]());
    expect(a.result.current[0]).toBe(true);
    expect(renderHook(() => useDismissedFailure('run:1')).result.current[0]).toBe(true);
    expect(renderHook(() => useDismissedFailure('job:1')).result.current[0]).toBe(false);
  });
});

describe('failureDetail', () => {
  it('exports the failure group part', () => {
    expect(typeof FailureGroup).toBe('function');
  });
});
