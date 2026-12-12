// CRSP770 (prototype LOOK216 `reporting11.JobsScreen`, owner 08 Dec): the top of the three Jobs tabs (Live, History,
// Issues), one part so every tab has the same title line and tab row. The title line counts the jobs that run, wait and
// are stuck, with the live mark; the Issues tab carries its count (stuck jobs and the failures of the last hour) and the
// problem tone above 0. Each tab keeps its own address. LOOK316 (D553): on the Board the title line is the Runs board's:
// running, waiting, done, failed, the numbers of the Board's columns and its Failed toggle (the page passes them as `board`);
// a stuck job keeps its mark on its card.
import { PageHeader, useNow } from '@crsp/ui';
import { useMemo } from 'react';
import { useNoCrumbs } from '../../common/listParts';
import { useFinishedJobs, useLiveJobs } from '../../common/model/hooks';
import type { JobItem } from '../../common/model/types';
import { fact, liveAt } from '../../common/titleLine';
import { TOP_WORDS } from '../../common/words';

const HOUR = 3600;

/** A waiting job is stuck when no free slot will take it (no runner has its labels, its machine drains, …); waiting for a
 * free slot is the normal queue. */
export const isStuck = (j: JobItem): boolean =>
  j.state === 'waiting' &&
  !!j.view.def.waitReason &&
  j.view.def.waitReason !== 'free_slot';

const isFailed = (j: JobItem): boolean => j.state === 'failed' || j.state === 'timed out';

/** The jobs of the Issues tab: stuck now, and failed or timed out in the last hour (newest first). Undefined while they load. */
export function useJobIssues():
  { stuck: JobItem[]; failed: JobItem[]; live: readonly JobItem[] } | undefined {
  // The hour starts at a whole minute, so the query is the same on every render of that minute.
  const minute = Math.floor(useNow() / 60_000);
  const from = useMemo(() => minute * 60 - HOUR, [minute]);
  const live = useLiveJobs();
  const finished = useFinishedJobs({ from });
  if (live.state !== 'ready' || finished.state !== 'ready') return undefined;
  return {
    live: live.data.rows,
    stuck: live.data.rows.filter(isStuck),
    failed: finished.data.rows.filter((j) => isFailed(j) && j.at >= from),
  };
}

/** The numbers of the Jobs board: its three columns and the red cards (the Failed toggle's count). */
export interface JobsBoardFacts {
  running: number;
  waiting: number;
  done: number;
  failed: number;
}

export function JobsTop({ board }: { board?: JobsBoardFacts | undefined }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const issues = useJobIssues();
  const running = issues?.live.filter((j) => j.state === 'running').length ?? 0;
  const waiting = issues?.live.filter((j) => j.state === 'waiting').length ?? 0;
  const stuck = issues?.stuck.length ?? 0;
  return (
    <>
      <PageHeader
        title="Jobs"
        facts={
          board
            ? [
                fact(board.running, TOP_WORDS.running),
                fact(board.waiting, TOP_WORDS.waiting, 'warning'),
                fact(board.done, TOP_WORDS.done),
                fact(board.failed, TOP_WORDS.failed, 'danger'),
              ]
            : issues
              ? [
                  fact(running, TOP_WORDS.running),
                  fact(waiting, TOP_WORDS.waiting, 'warning'),
                  ...(stuck ? [fact(stuck, TOP_WORDS.stuck, 'danger')] : []),
                ]
              : []
        }
        live={liveAt(t)}
      />
    </>
  );
}
