// The areas of the Doctor and the status word of a severity (UX-58). A check id starts with its area (doctor spec).
import type { StatusKind } from '@snap/ui';
import type { Schemas } from '../../api/api';

type Severity = Schemas['Severity'];
type Finding = Schemas['DoctorFinding'];

export const AREAS: [string, string][] = [
  ['machine', 'Machines'],
  ['backend', 'Backends'],
  ['runner', 'Runners'],
  ['github', 'GitHub registration'],
  ['repo', 'Repository variables'],
  ['workflow', 'Workflow labels'],
  ['controller', 'Controller'],
];

export function areaOf(check: string): string {
  const prefix = check.split('.')[0] ?? check;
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
