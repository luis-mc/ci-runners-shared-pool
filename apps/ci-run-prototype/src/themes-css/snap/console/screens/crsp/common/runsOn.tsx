// CRSP957: the ONE "Runs on" of the console: its words, its chip, its filter and who owns a run. A place is a crsp
// machine, GitHub-hosted or AWS; a job with no runner yet says "Not started" with its planned target. Rows, headers,
// checks, timelines, boards and the job list all draw it from here.
import { Tag, type FilterDef } from '@snap/ui';
import type { Schemas } from '../../../api/api';
import { RUNS_ON_WORDS as W } from './words';

export type RunsOn = Schemas['RunsOn'];

export const runsOnWord = (x: RunsOn): string =>
  x.kind === 'none' ? W.planned(x.planned ?? '') : (x.name ?? '');

/** All the places of a run in one short text, for the places that only take words. */
export const runsOnText = (all: readonly RunsOn[]): string =>
  all.map(runsOnWord).join(' + ');

export function RunsOnChips({ on }: { on: readonly RunsOn[] }) {
  return (
    // Spans only: the line under a title is a paragraph.
    <span>
      {on.map((x, i) => (
        <span key={runsOnWord(x)}>
          {i ? ' ' : ''}
          <Tag>{runsOnWord(x)}</Tag>
        </span>
      ))}
    </span>
  );
}

const kindOf = (x: RunsOn) => (x.kind === 'none' ? x.planned_kind : x.kind);

/** crsp starts and stops its machines and its AWS instances; a run only on GitHub-hosted is GitHub's. */
export const ownedByCrsp = (all: readonly RunsOn[]): boolean =>
  all.length === 0 || all.some((x) => kindOf(x) !== 'github');

export type RunsOnFilter = 'mine' | 'github' | 'aws' | 'all';

export const runsOnFilterOf = (v: string | undefined): RunsOnFilter =>
  v === 'github' || v === 'aws' || v === 'all' ? v : 'mine';

export function matchesRunsOn(all: readonly RunsOn[], f: RunsOnFilter): boolean {
  if (f === 'all' || all.length === 0) return true;
  if (f === 'mine') return ownedByCrsp(all);
  return all.some((x) => kindOf(x) === f);
}

/** The Runs-on filter: My machines is the default, so it has no "empty" answer. */
export function runsOnDef(
  value: string | undefined,
  rows: readonly (readonly RunsOn[])[],
): FilterDef {
  const n = (f: RunsOnFilter) => rows.filter((r) => matchesRunsOn(r, f)).length;
  return {
    id: 'on',
    label: W.runsOn,
    kind: 'select',
    value: runsOnFilterOf(value),
    options: [
      { value: 'mine', label: W.mine, count: n('mine') },
      { value: 'github', label: W.github, count: n('github') },
      { value: 'aws', label: W.aws, count: n('aws') },
      { value: 'all', label: W.all, count: n('all') },
    ],
  };
}
