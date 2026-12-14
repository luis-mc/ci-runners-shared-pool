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
import { installAws } from './aws';
import { installRunnerPlans } from './runnerPlans';

export { ProtoClockBridge } from './bridge';

export function installProtoApi(mock: Mock): void {
  installSimDate();
  protoClock.start();
  mock.protoMode = true;
  installCore(mock);
  installAnalytics(mock);
  installServices(mock);
  installRemoval(mock);
  installRunnerFit(mock);
  installRunnerModel(mock);
  installAws(mock);
  installRunnerPlans(mock);
  mock.protoMode = false;
  startEvents(mock);
  const w = window as unknown as { __demo?: Record<string, unknown> };
  w.__demo = { ...(w.__demo ?? {}), clock: protoClock };
}
