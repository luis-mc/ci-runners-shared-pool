// CRSP732 (WP-A), CRSP770 (prototype `reporting11.JobsLive`, owner 08 Dec): the jobs that run or wait. The Jobs top (title
// line, Live/History/Issues tabs), one view tab row (List, Timeline, the layout's pictures) with the filters on the same
// row (state, repository, machine, runner), and the one job list (a row opens the job's page). Kept from the old Now
// page, in the one More section: the timer alert and the busy runners the pool does not track.
import { matchesRunsOn, runsOnDef, runsOnFilterOf } from '../../common/runsOn';
import type { JobItem } from '../../common/model/types';
import { usePoolFilters as useListFilters } from '../../common/poolFilters';
import { Empty, FilterBar, MoreSection, Page, ViewFrame, useNow } from '@snap/ui';
import { Load } from '../../../common';
import { useOverview } from '../../../pool/livePool';
import { TimerAlert, UntrackedBusyNotice } from '../../../pool/poolPanes';
import {
  FRAME_WORDS,
  Reloadable,
  boardStateDef,
  liveStateDef,
  repoDef,
  useWhereDefs,
} from '../../common/listParts';
import { useFinishedJobs, useLiveJobs, useLiveRuns } from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import { liveStateOf } from '../../common/poolFilters';
import { JobsBoard } from '../../common/stateBoards';
import { JobsTimeline } from '../../common/jobsTimeline';
import { ShowSwitch } from '../../common/showSwitch';
import type { JobsView } from '../../common/views';
import { WORDS } from '../../common/words';
import { JobsTop, useJobIssues } from './jobsTop';

/** The timer alert and the busy runners the pool does not track, in the More section (only when there is one). */
function LiveNotices() {
  const { overview } = useOverview();
  if (!overview) return null;
  const timers = overview.running.some((j) => j.timer_deadline);
  const untracked = overview.untracked_busy ?? [];
  if (!timers && untracked.length === 0) return null;
  return (
    <MoreSection>
      <TimerAlert running={overview.running} />
      <UntrackedBusyNotice runners={untracked} />
    </MoreSection>
  );
}

export function JobsLiveView({ view }: { view: JobsView }) {
  return <Reloadable>{(reload) => <JobsLive view={view} reload={reload} />}</Reloadable>;
}

function JobsLive({ view, reload }: { view: JobsView; reload: () => void }) {
  const t = useNow() / 1000;
  const issues = useJobIssues();
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveJobs(listFilterOf({ ...f, q: '' }));
  const finished = useFinishedJobs(listFilterOf({ ...f, q: '' }), 30);
  const liveRuns = useLiveRuns(listFilterOf({ ...f, q: '' }));
  const jobState = liveStateOf(f.state ?? '');
  return (
    <Page>
      {view === 'board' ? null : <JobsTop />}
      <Load result={live} what="jobs" reload={reload}>
        {({ rows: liveRows }) => {
          // LOOK291 (owner 10 Dec): a job that failed in a run still going stays in the list until its run ends, so
          // Runs and Jobs agree and All is the sum of the state buttons (running + waiting + failed).
          const activeRuns = new Set(
            liveRuns.state === 'ready' ? liveRuns.data.rows.map((r) => r.def.id) : [],
          );
          const on = runsOnFilterOf(f.on);
          const mine = (j: JobItem) => matchesRunsOn(j.view.def.runsOn, on);
          const failedAll = (issues?.failed ?? []).filter((j) =>
            activeRuns.has(j.run.id),
          );
          const failed = failedAll.filter(mine);
          const liveHere = liveRows.filter(mine);
          const running = liveHere.filter((j) => j.state === 'running');
          const waiting = liveHere.filter((j) => j.state === 'waiting');
          const rows = [...failed, ...waiting, ...running];
          const shown =
            jobState === 'running'
              ? running
              : jobState === 'waiting'
                ? waiting
                : jobState === 'failed'
                  ? failed
                  : rows;
          const done = finished.state === 'ready' ? finished.data : undefined;
          // LOOK314 (D548): on the Board the State buttons are its columns (Waiting, Running, Done) and Failed, which finds every red
          // card (a job that failed in a run still going, shown in Running, and a job that ended failed, in Done).
          const finishedRows = (done?.rows ?? []).filter(mine);
          const doneAll =
            (done?.total ?? 0) - (done?.rows.length ?? 0) + finishedRows.length;
          const redDone = finishedRows.filter(
            (j) => j.state === 'failed' || j.state === 'timed out',
          );
          const red = failed.length + redDone.length;
          const redOnly = jobState === 'failed';
          const bWaiting = redOnly ? [] : waiting;
          const bRunning = redOnly ? failed : [...running, ...failed];
          const bDone = redOnly ? redDone : finishedRows;
          const bDoneTotal = redOnly ? redDone.length : doneAll;
          const count =
            view === 'board'
              ? plural(bWaiting.length + bRunning.length + bDoneTotal, 'job', 'jobs')
              : plural(shown.length, 'job', 'jobs');
          const defs = [
            view === 'board'
              ? boardStateDef(jobState, red)
              : liveStateDef(jobState, {
                  all: rows.length,
                  running: running.length,
                  waiting: waiting.length,
                  failed: failed.length,
                }),
            repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
            ...where,
            runsOnDef(
              f.on,
              [...failedAll, ...liveRows].map((j) => j.view.def.runsOn),
            ),
          ];
          return (
            <>
              {view === 'board' ? (
                <JobsTop
                  board={{
                    running: bRunning.length,
                    waiting: bWaiting.length,
                    done: bDoneTotal,
                    failed: red,
                  }}
                />
              ) : null}
              <ViewFrame
                title={view === 'board' ? WORDS.runsViewBoard : WORDS.runsViewTimeline}
                count={
                  view === 'board'
                    ? bWaiting.length + bRunning.length + bDoneTotal
                    : shown.length
                }
                filters={defs}
                words={FRAME_WORDS}
                switcher={<ShowSwitch value="jobs" />}
                controls={
                  <FilterBar
                    label="Jobs"
                    filters={defs}
                    onChange={setF}
                    fold={false}
                    count={count}
                  />
                }
              >
                {view === 'board' ? (
                  <JobsBoard
                    waiting={bWaiting}
                    running={bRunning}
                    done={bDone}
                    doneTotal={bDoneTotal}
                  />
                ) : shown.length === 0 ? (
                  <Empty title={WORDS.noLiveJob} />
                ) : (
                  <JobsTimeline
                    jobs={shown}
                    t={t}
                    label="Active jobs"
                    emptyText={WORDS.noLiveJob}
                  />
                )}
              </ViewFrame>
              <LiveNotices />
            </>
          );
        }}
      </Load>
    </Page>
  );
}
