// LOOK276 (D510): the flow of a run on the console: the jobs of a `RunView` as the shared `RunFlow` (columns by
// `needs`, matrix groups folded). A job that opens goes to its page. The page passes data only.
import { useNavigate } from 'react-router-dom';
import { RunFlow, RunJobsList, type RunFlowNode } from '@snap/ui';
import { jobStatus } from './states';
import type { RunView } from './model/types';
import { runPath } from './paths';
import { dur } from './format';
import { WORDS } from './words';

const baseName = (name: string) => name.replace(/ \(.*\)$/, '');

function nodesOf(
  run: RunView,
  go: ((jobId: number) => void) | undefined,
  currentId?: number,
): RunFlowNode[] {
  const bases = new Map<string, number>();
  run.jobs.forEach((j) => {
    const b = baseName(j.def.name);
    bases.set(b, (bases.get(b) ?? 0) + 1);
  });
  return run.jobs.map((j) => {
    const s = jobStatus(j.state);
    const b = baseName(j.def.name);
    return {
      id: j.def.name,
      label: j.def.name,
      status: s.kind,
      word: s.word,
      sub:
        j.state === 'running' || j.state === 'passed' || j.state === 'failed'
          ? dur(j.elapsed)
          : undefined,
      group: (bases.get(b) ?? 0) >= 3 ? b : undefined,
      blocked: j.state === 'upcoming' || undefined,
      current: currentId === j.def.id || undefined,
      onOpen: go ? () => go(j.def.id) : undefined,
    };
  });
}

const groupText = (n: number, parts: readonly [string, number][]): string =>
  parts.length === 1
    ? `${n} jobs ${parts[0]?.[0] === 'passed' ? 'completed' : (parts[0]?.[0] ?? '')}`
    : `${n} jobs: ${parts.map(([w, c]) => `${c} ${w}`).join(', ')}`;

export function RunFlowView({
  run,
  pickJobs = true,
}: {
  run: RunView;
  pickJobs?: boolean;
}) {
  const navigate = useNavigate();
  const nodes = nodesOf(
    run,
    pickJobs ? (id) => void navigate(runPath(run.def.id, id)) : undefined,
  );
  const edges = run.jobs.flatMap((j) =>
    (j.def.needs ?? []).map((n) => [n, j.def.name] as const),
  );
  return (
    <RunFlow
      nodes={nodes}
      edges={edges}
      empty={WORDS.flowEmpty}
      words={{
        label: WORDS.flowLabel,
        show: WORDS.flowShowAll,
        hide: WORDS.flowHide,
        blocked: WORDS.flowBlocked,
        after: WORDS.flowAfter,
        group: groupText,
      }}
    />
  );
}

/** The "All jobs" list of the run page: a job opens its log; a matrix folds behind a chevron. */
export function RunJobsView({ run, currentId }: { run: RunView; currentId?: number }) {
  const navigate = useNavigate();
  return (
    <RunJobsList
      nodes={nodesOf(run, (id) => void navigate(runPath(run.def.id, id)), currentId)}
      label={WORDS.flowAllJobs}
      empty={WORDS.flowEmpty}
      groupText={groupText}
    />
  );
}
