// The areas of the Doctor and the status word of a severity (UX-58). A check id starts with its area (doctor spec).
import type { StatusKind } from '@snap/ui';
import type { Schemas } from '../../api/api';

type Severity = Schemas['Severity'];
type Finding = Schemas['DoctorFinding'];

/** LOOK406: the areas of the Checks tab, in screen order. */
export const AREA_NAMES = [
  'Pool',
  'GitHub and webhook',
  'Repositories',
  'Machines',
  'Runners',
  'Images and caches',
] as const;

/** A server check id starts with its area word; this maps that word to one of the areas. */
const PREFIX_AREA: Record<string, (typeof AREA_NAMES)[number]> = {
  pool: 'Pool',
  controller: 'Pool',
  github: 'GitHub and webhook',
  webhook: 'GitHub and webhook',
  repo: 'Repositories',
  repository: 'Repositories',
  workflow: 'Repositories',
  machine: 'Machines',
  backend: 'Machines',
  runner: 'Runners',
  image: 'Images and caches',
  cache: 'Images and caches',
};

/** The area of a check: the area the finding names (its subject kind) when that is one of ours, else the area word the
 * check id starts with; never a name made of the check and its machine (LOOK406). */
export function areaOf(f: {
  check: string;
  subject?: { kind?: string } | undefined;
}): string {
  const kind = f.subject?.kind;
  const named = AREA_NAMES.find((n) => n === kind);
  if (named) return named;
  const prefix = (f.check.split('.')[0] ?? f.check).toLowerCase();
  const byKind = kind ? PREFIX_AREA[kind.toLowerCase()] : undefined;
  return PREFIX_AREA[prefix] ?? byKind ?? 'Pool';
}

/** Sorts area names in screen order. */
export function areaOrder(a: string, b: string): number {
  const order: readonly string[] = AREA_NAMES;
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
