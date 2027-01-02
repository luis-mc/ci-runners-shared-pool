// LOOK276 (D510): the flow of a run on the console: the jobs of a `RunView` as the shared `RunFlow` (columns by
// `needs`, matrix groups folded). A job that opens goes to its page. The page passes data only.
import { RUN_WORDS } from './runPageWords';
import { runsOnText } from './runsOn';
import { useNavigate } from 'react-router-dom';
import { RunFlow, RunJobsList, STATUS_GLYPH, type RunFlowNode } from '@snap/ui';
import { jobStatus, runStatus } from './states';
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
  const seen = new Map<string, number>();
  return run.jobs.map((j) => {
    const s = jobStatus(j.state);
    const b = baseName(j.def.name);
    const grouped = (bases.get(b) ?? 0) >= 3;
    const at = (seen.get(b) ?? 0) + 1;
    seen.set(b, at);
    // LOOK297: a child that has the group's own name (no matrix values in it) is named by its place in the group.
    const label =
      grouped && j.def.name === b
        ? `${b} (shard ${at} of ${bases.get(b) ?? at})`
        : j.def.name;
    return {
      id: j.def.name,
      label,
      status: s.kind,
      word: s.word,
      tag: runsOnText(j.def.runsOn) || undefined,
      // The time of a job that ran; the state word of one that did not (not started, skipped), never an empty row.
      sub: j.def.carriedFrom
        ? RUN_WORDS.carried(j.def.carriedFrom)
        : j.state === 'running' ||
            j.state === 'passed' ||
            j.state === 'failed' ||
            j.state === 'timed out'
          ? dur(j.elapsed)
          : s.word,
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

/** LOOK297: the side list's group meta as counts with their icons ("\u2715 1 \u2713 2"); the words are its title. */
function compactGroup(run: RunView) {
  const kind = new Map(
    run.jobs.map((j) => [jobStatus(j.state).word, jobStatus(j.state).kind]),
  );
  return (_n: number, parts: readonly [string, number][]): string =>
    parts.map(([w, c]) => `${STATUS_GLYPH[kind.get(w) ?? 'off']}${c}`).join(' ');
}

export function RunFlowView({
  run,
  pickJobs = true,
  onPick,
  currentId,
}: {
  run: RunView;
  pickJobs?: boolean;
  /** LOOK292: a job pressed in the flow is picked on the page (the address becomes `/runs/<run>/jobs/<job>`). */
  onPick?: ((id: number) => void) | undefined;
  currentId?: number | undefined;
}) {
  const navigate = useNavigate();
  const nodes = nodesOf(
    run,
    onPick ?? (pickJobs ? (id) => void navigate(runPath(run.def.id, id)) : undefined),
    currentId,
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

/** The jobs of the run at the side of the run page (LOOK295): a job is picked (the address names it), a matrix folds behind a chevron,
 * and "Summary" above them is picked when no job is. */
export function RunJobsView({
  run,
  currentId,
  onPick,
  summary,
}: {
  run: RunView;
  currentId?: number | undefined;
  onPick: (id: number) => void;
  summary: { label: string; onOpen: () => void };
}) {
  return (
    <RunJobsList
      lead={{
        ...summary,
        current: currentId === undefined,
        state: runStatus(run.state).kind,
      }}
      nodes={nodesOf(run, onPick, currentId)}
      label={WORDS.flowAllJobs}
      empty={WORDS.flowEmpty}
      groupText={compactGroup(run)}
      groupTitle={groupText}
    />
  );
}
