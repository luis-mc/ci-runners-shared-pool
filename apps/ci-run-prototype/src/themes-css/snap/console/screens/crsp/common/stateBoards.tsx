// LOOK281 (D521): the boards of Runs and Jobs, Waiting / Running / Done, on the one shared `StateBoard`. Jobs draw job
// cards, Runs draw run cards, so the two pages never show the same list. The page passes the rows each column holds
// (already narrowed by its State buttons); a column draws at most CARDS cards and says how many there are.
import { StateBoard, type BoardCardData, type BoardColumnData } from '@snap/ui';
import { dur, repoShort } from './format';
import { runPath } from './paths';
import { runsOnText } from './runsOn';
import type { JobItem, RunView } from './model/types';
import { jobStatus, runStatus } from './states';
import { isStuck } from '../pool/views/jobsTop';
import { TOP_WORDS, WORDS, refOf, workflowRun } from './words';

const CARDS = 12;

const column = (
  id: string,
  title: string,
  rows: readonly BoardCardData[],
  count = rows.length,
): BoardColumnData => ({
  id,
  title,
  count,
  cards: rows.slice(0, CARDS),
  emptyText: WORDS.boardEmptyColumn,
});

const jobCard = (j: JobItem): BoardCardData => {
  const d = j.view.def;
  const st = jobStatus(j.state);
  return {
    id: String(j.id),
    to: runPath(j.run.id, j.id),
    title: j.job.name,
    tag: runsOnText(d.runsOn) || undefined,
    status: st.kind,
    // LOOK316 (D553): the header no longer counts stuck jobs; a stuck job keeps its mark on the card.
    word: isStuck(j) ? `${st.word}, ${TOP_WORDS.stuck}` : st.word,
    lines: [
      [
        j.run.title === j.run.workflow ? '' : j.run.title,
        workflowRun(j.run),
        repoShort(j.run.repo),
      ]
        .filter(Boolean)
        .join(' · '),
      j.state === 'waiting'
        ? `${WORDS.jobWaitsForRunner}${d.labels.length ? ` (${WORDS.jobNeedsLabels} ${d.labels.join(', ')})` : ''}`
        : `${st.word} ${dur(j.ran)}${d.machineName ? ` · ${d.machineName}` : ''}`,
    ],
  };
};

const runCard = (r: RunView): BoardCardData => {
  const st = runStatus(r.state);
  return {
    id: String(r.def.id),
    to: runPath(r.def.id),
    title: r.def.title === r.def.workflow ? workflowRun(r.def) : r.def.title,
    status: st.kind,
    word: st.word,
    tag: runsOnText(r.def.runsOn) || undefined,
    lines: [
      `${workflowRun(r.def)} · ${repoShort(r.def.repo)}`,
      `${refOf(r.def)} · ${r.jobTotal ?? r.jobs.length} jobs · ${dur(r.elapsed)}`,
    ],
  };
};

export function JobsBoard({
  waiting,
  running,
  done,
  doneTotal,
}: {
  waiting: readonly JobItem[];
  running: readonly JobItem[];
  done: readonly JobItem[];
  doneTotal: number;
}) {
  return (
    <StateBoard
      label="Jobs by state"
      columns={[
        column('waiting', WORDS.boardWaiting, waiting.map(jobCard)),
        column('running', WORDS.boardRunning, running.map(jobCard)),
        column('done', WORDS.boardDone, done.map(jobCard), doneTotal),
      ]}
    />
  );
}

export function RunsBoard({
  waiting,
  running,
  done,
  doneTotal,
}: {
  waiting: readonly RunView[];
  running: readonly RunView[];
  done: readonly RunView[];
  doneTotal: number;
}) {
  return (
    <StateBoard
      label="Runs by state"
      columns={[
        column('waiting', WORDS.boardWaiting, waiting.map(runCard)),
        column('running', WORDS.boardRunning, running.map(runCard)),
        column('done', WORDS.boardDone, done.map(runCard), doneTotal),
      ]}
    />
  );
}
