// LOOK270 (WP0): `window.__protoDump(t?)` lists the counts and named records of the prototype's sample data, so
// scripts/proto-parity.mjs can compare the Themes as CSS console against it. Prototype scaffolding, read-only.
import { useEffect } from 'react';
import { MACHINES, REPOS, RUNS_BY_ID } from './data';
import {
  JOB_RECS,
  RUN_RECS,
  RUN_REPOS,
  jobAt,
  jobItems,
  liveJobs,
  liveRuns,
  runAt,
  runsAt,
} from './model';
import { SETTING_DEFS, useStore } from './store';
import { serverChecks } from './checks';
import { useRegistry } from './registry217';
import { useServices } from './services217data';
import { imagesSummary } from './images218';
import {
  elsewhere,
  repoTrends,
  savings,
  suggestions,
  waitBySystem,
  type RangeId,
} from './analyticsdata';
import { useSim } from './sim';

const sum = (xs: readonly number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

function dump(t: number, store: unknown, reg: unknown, svc: unknown) {
  const s = store as { audit: readonly unknown[]; settings: Record<string, string> };
  const r = reg as { images: readonly { name: string }[]; vulns: readonly unknown[] };
  const v = svc as { builds: readonly unknown[]; caches: readonly unknown[] };
  const runs = runsAt(t);
  const jobs = jobItems(t);
  const range: RangeId = '14d';
  const sav = savings(range);
  const run777 = runAt(RUN_RECS.find((x) => x.number === 777 && x.repo === 'luis-mc/moobable')!, t);
  const job777 = run777.jobs.map((j) => j.def);
  const failing = run777.jobs.flatMap((j) =>
    j.failedStep ? [{ job: j.def.name, step: j.failedStep.n, name: j.failedStep.name }] : [],
  );
  const gameRoom = MACHINES.find((m) => m.name === 'GameRoomPC');
  const checks = serverChecks();
  return {
    t,
    counts: {
      runRecs: RUN_RECS.length,
      jobRecs: JOB_RECS.length,
      runsAt: runs.length,
      jobsAt: jobs.length,
      liveRuns: liveRuns(t).length,
      liveJobs: liveJobs(t).length,
      runsByState: Object.fromEntries(
        [...new Set(runs.map((x) => x.state))].map((k) => [k, runs.filter((x) => x.state === k).length]),
      ),
      jobsByState: Object.fromEntries(
        [...new Set(jobs.map((x) => x.state))].map((k) => [k, jobs.filter((x) => x.state === k).length]),
      ),
      machines: MACHINES.length,
      runners: MACHINES.reduce((n, m) => n + m.runners.length, 0),
      repos: REPOS.length,
      runRepos: RUN_REPOS.length,
      settings: SETTING_DEFS.length,
      settingsStore: Object.keys(s.settings).length,
      audit: s.audit.length,
      doctorChecks: checks.length,
      doctorProblems: checks.filter((c) => !c.ok).length,
      images: r.images.length,
      vulns: r.vulns.length,
      builds: v.builds.length,
      caches: v.caches.length,
      imagesSummary: imagesSummary(reg as never, svc as never, t),
    },
    analytics: {
      range,
      repoTrendRuns: sum(repoTrends(range).map((x) => x.runs)),
      repoTrendRepos: repoTrends(range).length,
      savedTotal: sum([sav.total]),
      savedMinutes: sav.totalMin,
      suggestions: suggestions(range).length,
      elsewhere: elsewhere(range).length,
      waitSystems: waitBySystem(t, range).length,
    },
    named: {
      run777: {
        id: run777.def.id,
        number: run777.def.number,
        title: run777.def.title,
        repo: run777.def.repo,
        pr: run777.def.pr?.number,
        attempt: run777.def.attempt,
        state: run777.state,
        jobs: job777.map((d) => d.name),
        steps: run777.jobs.map((j) => j.steps.length),
        totalSteps: sum(run777.jobs.map((j) => j.steps.length)),
        failing,
      },
      run777ById: RUNS_BY_ID.get(46929866464)?.number,
      gameRoomPC: gameRoom && {
        id: gameRoom.id,
        os: gameRoom.os,
        slots: gameRoom.slots,
        runners: gameRoom.runners.map((x) => x.name),
      },
      jobSample: jobAt(JOB_RECS[0]!, t).state,
    },
  };
}

type Dump = ReturnType<typeof dump>;
declare global {
  interface Window {
    __protoDump?: (t?: number) => Dump;
  }
}

/** Mount once inside the sim provider; it renders nothing. */
export function ProtoDumpProbe() {
  const { t } = useSim();
  const store = useStore();
  const reg = useRegistry();
  const svc = useServices();
  useEffect(() => {
    window.__protoDump = (at?: number) => dump(at ?? t, store, reg, svc);
  }, [t, store, reg, svc]);
  return null;
}
