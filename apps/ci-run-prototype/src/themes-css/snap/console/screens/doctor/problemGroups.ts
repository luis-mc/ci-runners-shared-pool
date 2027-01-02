// Similar problems in one row (LOOK237, prototype `doctor214.tsx`): the offline runners of one machine, the leftovers of
// an older install on several machines, one problem that many repositories share. A row of a group acts on all its
// members; the members are listed in its expand. Pure data, no React. A problem alone stays its own row.
import { canFix, asksFirst } from './fixClient';
import { MACHINES_PATH, machinePath } from '../crsp/common/paths';
import { isLeftovers, isOfflineRunner, type Problem } from './problems';

export interface ProblemGroup {
  /** The id of the row: the id of its first member when it is alone, else `group:<key>`. */
  id: string;
  /** The first member: the row's status, fix and detail come from it. */
  head: Problem;
  members: Problem[];
  /** The object of the row: a name, or "N repositories" for a group. */
  obj: string;
  to?: string | undefined;
  what: string;
  /** What the group is by: leftovers of many machines, runners of one machine, one problem of many objects. */
  by?: 'leftovers' | 'machine' | 'same' | undefined;
}

const NOUN: Record<string, [string, string]> = {
  repository: ['repository', 'repositories'],
  variable: ['repository', 'repositories'],
  machine: ['machine', 'machines'],
  runner: ['runner', 'runners'],
};

export const count = (n: number, kind: string): string => {
  const [one, many] = NOUN[kind] ?? ['item', 'items'];
  return `${n} ${n === 1 ? one : many}`;
};

const lcFirst = (t: string): string =>
  /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;

function keyOf(
  p: Problem,
): { key: string; by: NonNullable<ProblemGroup['by']> } | undefined {
  const f = p.f;
  if (isLeftovers(f)) return { key: 'leftovers', by: 'leftovers' };
  if (isOfflineRunner(f) && f.machine)
    return { key: `machine:${f.machine.id}`, by: 'machine' };
  // The same problem on many objects was merged by `problemsOf` (LOOK493); a registration is one row a thing.
  return undefined;
}

function single(p: Problem): ProblemGroup {
  // LOOK493: a problem `problemsOf` merged is a row of its members (one fix for all, the list in its expand).
  if (p.members && p.members.length > 1)
    return {
      id: p.id,
      head: p,
      members: p.members,
      by: 'same',
      obj: p.obj,
      to: p.to,
      what: lcFirst(p.what),
    };
  return { id: p.id, head: p, members: [p], obj: p.obj, to: p.to, what: p.what };
}

/** The rows of a list of problems: the order is kept, a group sits where its first member was. */
export function groupProblems(problems: readonly Problem[]): ProblemGroup[] {
  const buckets = new Map<string, Problem[]>();
  const by = new Map<string, NonNullable<ProblemGroup['by']>>();
  for (const p of problems) {
    const k = keyOf(p);
    if (!k) continue;
    buckets.set(k.key, [...(buckets.get(k.key) ?? []), p]);
    by.set(k.key, k.by);
  }
  const out: ProblemGroup[] = [];
  const done = new Set<string>();
  for (const p of problems) {
    const k = keyOf(p);
    const members = k ? buckets.get(k.key) : undefined;
    if (!k || !members || members.length < 2) {
      out.push(single(p));
      continue;
    }
    if (done.has(k.key)) continue;
    done.add(k.key);
    out.push(groupOf(k.key, k.by, members));
  }
  return out;
}

function groupOf(
  key: string,
  by: NonNullable<ProblemGroup['by']>,
  members: Problem[],
): ProblemGroup {
  const head = members[0]!;
  const id = `group:${key}`;
  const n = members.length;
  if (by === 'leftovers') {
    const total = members.reduce((sum, m) => sum + (m.f.items?.length ?? 0), 0);
    return {
      id,
      head,
      members,
      by,
      obj: count(n, 'machine'),
      to: MACHINES_PATH,
      what: `${total} leftovers of an older install`,
    };
  }
  if (by === 'machine' && head.f.machine) {
    return {
      id,
      head,
      members,
      by,
      obj: count(n, 'runner'),
      to: machinePath(head.f.machine.id),
      what: `on ${head.f.machine.name} offline on GitHub`,
    };
  }
  return {
    id,
    head,
    members,
    by,
    obj: `${count(n, head.f.subject.kind)}:`,
    what: lcFirst(head.what),
  };
}

/** A group's fix runs when every member has the same engine fix; the row then says it once for all. */
export const groupFix = (g: ProblemGroup): boolean =>
  g.members.length > 1 && g.members.every((m) => canFix(m.f));
export const groupAsks = (g: ProblemGroup): boolean =>
  g.members.some((m) => asksFirst(m.f));
