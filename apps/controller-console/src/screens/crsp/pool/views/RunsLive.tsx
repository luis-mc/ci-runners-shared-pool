// CRSP732 (WP-A), CRSP770 (prototype `reporting11.RunsLiveScreen`, owner 08 Dec): the runs that wait or run. The title
// line carries the counts and the live mark; Live and History are the page's tab row; one view tab row (List, Timeline,
// the layout's pictures) with the filters on the same row (repository, machine, runner). Machine and runner narrow the
// runs to those with a live job there (read from the live jobs: the runs list cannot say where a run's jobs ran). A row
// opens the run's page.
import { usePoolFilters as useListFilters } from '../../common/poolFilters';
import {
  Empty,
  FilterBar,
  Loading,
  Message,
  Page,
  PageHeader,
  ViewFrame,
  useNow,
} from '@crsp/ui';
import { Navigate } from 'react-router-dom';
import { Load } from '../../../common';
import {
  FRAME_WORDS,
  Reloadable,
  boardStateDef,
  liveStateDef,
  repoDef,
  useNoCrumbs,
  useWhereDefs,
} from '../../common/listParts';
import {
  useFinishedRuns,
  useLiveJobs,
  useLiveRuns,
  useRunsWithJobs,
} from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import { liveStateOf } from '../../common/poolFilters';
import type { RunView } from '../../common/model/types';
import { RunsBoard } from '../../common/stateBoards';
import { RunsTimeline } from '../../common/runsTimeline';
import { fact, liveAt } from '../../common/titleLine';
import { ShowSwitch } from '../../common/showSwitch';
import { useRetiredViewPath, type RunsView } from '../../common/views';
import { TOP_WORDS, WORDS } from '../../common/words';

function LiveTimeline({ running, t }: { running: readonly RunView[]; t: number }) {
  const withJobs = useRunsWithJobs(running);
  return (
    <>
      {withJobs.state === 'ready' ? (
        <RunsTimeline runs={withJobs.data} t={t} header folded />
      ) : withJobs.state === 'failed' ? (
        <Message tone="problem">The jobs of these runs could not be read.</Message>
      ) : (
        <Loading what="Loading the jobs" />
      )}
    </>
  );
}

/** The ids of the runs with a live job on this machine or runner: undefined when neither filter is set, null while the
 * jobs load. */
function useRunsWhere(machine: string, runner: string): Set<number> | undefined | null {
  const jobs = useLiveJobs(listFilterOf({ machine, runner }));
  if (!machine && !runner) return undefined;
  if (jobs.state !== 'ready') return null;
  return new Set(jobs.data.rows.map((j) => j.run.id));
}

export function RunsLiveView({ view }: { view: RunsView }) {
  const retired = useRetiredViewPath();
  if (retired) return <Navigate to={retired} replace />;
  return <Reloadable>{(reload) => <RunsLive view={view} reload={reload} />}</Reloadable>;
}

function RunsLive({ view, reload }: { view: RunsView; reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveRuns(listFilterOf({ ...(f.repo ? { repo: f.repo } : {}) }));
  const ids = useRunsWhere(f.machine ?? '', f.runner ?? '');
  const doneList = useFinishedRuns(
    listFilterOf({ ...(f.repo ? { repo: f.repo } : {}) }),
    30,
  );
  return (
    <Page>
      <Load result={live} what="runs" reload={reload} heading="Runs">
        {({ rows }) => {
          const running = ids ? rows.filter((r) => ids.has(r.def.id)) : rows;
          const failing = running.filter((r) => r.state === 'failing').length;
          const waiting = running.filter((r) => r.state === 'waiting').length;
          const going = running.filter((r) => r.state === 'running').length;
          const runState = liveStateOf(f.state ?? '');
          const byState = (s: string) => running.filter((r) => r.state === s);
          // LOOK281 (D521): the State buttons narrow Timeline and Board (Radar and Pool map draw the whole pool).
          const shownRuns =
            runState === 'running'
              ? byState('running')
              : runState === 'waiting'
                ? byState('waiting')
                : runState === 'failed'
                  ? byState('failing')
                  : running;
          // LOOK314 (D548): on the Board the State buttons are its columns (Waiting, Running, Done) and Failed, which finds every
          // red card (a run still going with a failed job, in Running, and a run that ended failed, in Done).
          const finishedRows =
            doneList && doneList.state === 'ready' ? doneList.data.rows : [];
          const doneAll =
            doneList && doneList.state === 'ready' ? doneList.data.total : 0;
          const redDone = finishedRows.filter((r) => r.state === 'failed');
          const redOnly = runState === 'failed';
          const boardWaiting = redOnly ? [] : byState('waiting');
          const boardRun = redOnly
            ? byState('failing')
            : [...byState('running'), ...byState('failing')];
          const boardDoneRows = redOnly ? redDone : finishedRows;
          const boardDoneTotal = redOnly ? redDone.length : doneAll;
          const boardCount = boardWaiting.length + boardRun.length + boardDoneTotal;
          const defs = [
            view === 'board'
              ? boardStateDef(runState, failing + redDone.length)
              : liveStateDef(runState, {
                  all: running.length,
                  running: going,
                  waiting,
                  failed: failing,
                }),
            repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
            ...where,
          ];
          return (
            <>
              <PageHeader
                title="Runs"
                facts={
                  view === 'board'
                    ? [
                        fact(boardRun.length, TOP_WORDS.running),
                        fact(boardWaiting.length, TOP_WORDS.waiting, 'warning'),
                        fact(boardDoneTotal, TOP_WORDS.done),
                        fact(failing + redDone.length, TOP_WORDS.failed, 'danger'),
                      ]
                    : [
                        fact(running.length, TOP_WORDS.going),
                        fact(waiting, TOP_WORDS.waiting, 'warning'),
                        fact(failing, TOP_WORDS.failed, 'danger'),
                      ]
                }
                live={liveAt(t)}
              />
              <ViewFrame
                title={view === 'board' ? WORDS.runsViewBoard : WORDS.runsViewTimeline}
                count={view === 'board' ? boardCount : shownRuns.length}
                filters={defs}
                words={FRAME_WORDS}
                switcher={<ShowSwitch value="runs" />}
                controls={
                  <FilterBar
                    label="Runs"
                    filters={defs}
                    onChange={setF}
                    fold={false}
                    count={plural(
                      view === 'board' ? boardCount : shownRuns.length,
                      'run',
                      'runs',
                    )}
                  />
                }
              >
                {ids === null ? (
                  <Loading what="Loading the jobs" />
                ) : view === 'board' ? (
                  <RunsBoard
                    waiting={boardWaiting}
                    running={boardRun}
                    done={boardDoneRows}
                    doneTotal={boardDoneTotal}
                  />
                ) : shownRuns.length > 0 ? (
                  <LiveTimeline running={shownRuns} t={t} />
                ) : (
                  <Empty title={WORDS.noLiveRun} />
                )}
              </ViewFrame>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
