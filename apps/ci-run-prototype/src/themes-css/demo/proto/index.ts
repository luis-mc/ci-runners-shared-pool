// LOOK270: the prototype's sample data behind the console's /api/v1 calls (WP1: runs, jobs, machines, runners, overview,
// timeline, logs, repositories; later work packages add analytics, services, registry, doctor and settings).
import type { Mock } from '../fixtures';
import { installSimDate, protoClock } from './clock';
import { installAnalytics } from './analytics';
import { installCore } from './core';
import { installServices } from './services';
import { startEvents } from './events';
import { installRemoval } from './removal';
import { installRunnerFit } from './runnerFit';
import { installRunnerModel } from './runnerModel';
import './firstJobRun';
import { installAws } from './aws';
import { installPlaces } from './places';
import { installFirstRun } from './firstrun';
import { applyFirstRunFleet } from './world';
import { installScan } from './scan';
import { installJoin } from './join';
import { installUptime } from './uptime';
import { installProfiles } from './profiles';
import { installRunnerPlans } from './runnerPlans';
import { installRunnerOps } from './runnerOps';
import { installRegistrations } from './registrations';
import { installMachinePrefs } from './machinePrefs';
import { repositoryActivity } from './repos';

export { ProtoClockBridge } from './bridge';

export function installProtoApi(mock: Mock): void {
  installSimDate();
  protoClock.start();
  mock.protoMode = true;
  installCore(mock);
  installServices(mock);
  installRemoval(mock);
  installRunnerFit(mock);
  installRunnerModel(mock);
  installAws(mock);
  installPlaces(mock);
  installFirstRun(mock);
  installScan(mock);
  installJoin(mock);
  installRunnerPlans(mock);
  installRunnerOps(mock);
  installRegistrations(mock);
  installMachinePrefs(mock);
  installUptime(mock);
  installProfiles(mock);
  // LOOK388: last, so `/api/v1/jobs/stats` is not read as the job "stats" of `/api/v1/jobs/:id` (the last handler added wins).
  installAnalytics(mock);
  // Same rule: `/api/v1/repositories/activity` is not the repository "activity" of `/api/v1/repositories/:id`.
  mock.on('GET', '/api/v1/repositories/activity', () => repositoryActivity(protoClock.t));
  // LOOK416: after every module read the full fleet, a fresh install (First run) empties it.
  applyFirstRunFleet();
  mock.protoMode = false;
  startEvents(mock);
  const w = window as unknown as { __demo?: Record<string, unknown> };
  w.__demo = { ...(w.__demo ?? {}), clock: protoClock };
}
