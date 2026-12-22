// The areas of the Doctor and the status word of a severity (UX-58). A check id starts with its area (doctor spec).
import type { StatusKind } from '@crsp/ui';
import type { Schemas } from '../../api/api';

type Severity = Schemas['Severity'];
type Finding = Schemas['DoctorFinding'];

export const AREAS: [string, string][] = [
  ['pool', 'Pool'],
  ['github', 'GitHub and webhook'],
  ['repo', 'Repositories'],
  ['machine', 'Machines'],
  ['runner', 'Runners'],
  ['cache', 'Images and caches'],
];

/** The check prefixes that belong to an area whose name is not their own (prototype's six areas). */
const AREA_OF_PREFIX: Record<string, string> = {
  backend: 'pool',
  controller: 'pool',
  demand: 'pool',
  timers: 'pool',
  security: 'pool',
  workflow: 'repo',
  container: 'machine',
  kvm: 'machine',
  vm: 'machine',
  listener: 'runner',
};

export function areaOf(check: string): string {
  const raw = check.split('.')[0] ?? check;
  const prefix = AREA_OF_PREFIX[raw] ?? raw;
  return (
    AREAS.find(([p]) => p === prefix)?.[1] ??
    prefix.charAt(0).toUpperCase() + prefix.slice(1)
  );
}

/** Sorts area names in screen order; unknown areas last, by name. */
export function areaOrder(a: string, b: string): number {
  const order = AREAS.map(([, name]) => name);
  const x = order.indexOf(a);
  const y = order.indexOf(b);
  return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b);
}

export function severityStatus(s: Severity): { kind: StatusKind; word: string } {
  switch (s) {
    case 'ok':
      return { kind: 'ok', word: 'ok' };
    case 'fail':
      return { kind: 'failed', word: 'failed' };
    case 'warn':
      return { kind: 'waiting', word: 'warning' };
    case 'skip':
      return { kind: 'off', word: 'skipped' };
    default:
      return { kind: 'info', word: 'info' };
  }
}

export const isProblem = (f: Pick<Finding, 'severity'>): boolean =>
  f.severity === 'fail' || f.severity === 'warn';

/** LOOK496: the one rule of a setup issue of a machine or a runner. The Machines list, the machine page and the Runners
 * list all count by it (a runner row is a setup issue whose subject is that runner). */
export const isSetupIssue = (f: Pick<Finding, 'severity' | 'check'>): boolean =>
  isProblem(f) && (f.check.startsWith('machine.') || f.check.startsWith('runner.'));
