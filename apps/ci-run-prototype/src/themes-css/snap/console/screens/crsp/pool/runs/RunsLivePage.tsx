// CRSP732 (WP-A), CRSP770 (prototype `reporting11.RunsLiveScreen`, owner 08 Dec): the runs that wait or run. The title
// line carries the counts and the live mark; Live and History are the page's tab row; one view tab row (List, Timeline,
// the layout's pictures) with the filters on the same row (repository, machine, runner). Machine and runner narrow the
// runs to those with a live job there (read from the live jobs: the runs list cannot say where a run's jobs ran). A row
// opens the run's page.
import {
  Empty,
  FilterBar,
  Loading,
  Message,
  Page,
  PageControls,
  PageHeader,
  Pane,
  ViewFrame,
  useNow,
} from '@snap/ui';
import { useState } from 'react';
import { Load } from '../../../common';
import {
  FRAME_WORDS,
  Reloadable,
  liveStateDef,
  repoDef,
  useListFilters,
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
import type { RunView } from '../../common/model/types';
import { RunsBoard } from '../../common/stateBoards';
import { RunsTimeline } from '../../common/runsTimeline';
import { fact, liveAt } from '../../common/titleLine';
import { RunsTabs, runsPictureOf, useRunsView } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { TOP_WORDS, WORDS } from '../../common/words';

function LiveTimeline({ running, t }: { running: readonly RunView[]; t: number }) {
  const withJobs = useRunsWithJobs(running);
  return (
    <Pane title="Timeline" count={running.length}>
      {withJobs.state === 'ready' ? (
        <RunsTimeline runs={withJobs.data} t={t} header folded />
      ) : withJobs.state === 'failed' ? (
        <Message tone="problem">The jobs of these runs could not be read.</Message>
      ) : (
        <Loading what="Loading the jobs" />
      )}
    </Pane>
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

export function RunsLivePage() {
  return <Reloadable>{(reload) => <RunsLive reload={reload} />}</Reloadable>;
}

function RunsLive({ reload }: { reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const view = useRunsView();
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveRuns(listFilterOf({ ...(f.repo ? { repo: f.repo } : {}) }));
  const ids = useRunsWhere(f.machine ?? '', f.runner ?? '');
  const picture = runsPictureOf(view);
  const doneList = useFinishedRuns(
    listFilterOf({ ...(f.repo ? { repo: f.repo } : {}) }),
    30,
  );
  const [shown, setShown] = useState<number | undefined>(undefined);
  return (
    <Page>
      <Load result={live} what="runs" reload={reload} heading="Runs">
        {({ rows }) => {
          const running = ids ? rows.filter((r) => ids.has(r.def.id)) : rows;
          const failing = running.filter((r) => r.state === 'failing').length;
          const waiting = running.filter((r) => r.state === 'waiting').length;
          const going = running.filter((r) => r.state === 'running').length;
          const runState = f.state ?? '';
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
          const doneRuns =
            runState || !doneList || doneList.state !== 'ready' ? [] : doneList.data.rows;
          const defs = [
            ...(picture
              ? []
              : [
                  liveStateDef(runState, {
                    all: running.length,
                    running: going,
                    waiting,
                    failed: failing,
                  }),
                ]),
            repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
            ...where,
          ];
          return (
            <>
              <PageHeader
                title="Runs"
                facts={[
                  fact(running.length, TOP_WORDS.going),
                  fact(waiting, TOP_WORDS.waiting, 'warning'),
                  fact(failing, TOP_WORDS.failed, 'danger'),
                ]}
                live={liveAt(t)}
              />
              <RunsTabs current={view} />
              <PageControls>
                <FilterBar
                  label="Runs"
                  filters={defs}
                  onChange={setF}
                  fold={false}
                  count={
                    picture
                      ? shown === undefined
                        ? ''
                        : plural(shown, 'job', 'jobs')
                      : plural(shownRuns.length, 'run', 'runs')
                  }
                />
              </PageControls>
              <ViewFrame filters={defs} words={FRAME_WORDS}>
                {picture ? (
                  <VisualBody
                    visual={picture.visual}
                    view={picture.inner}
                    where={{ repo: f.repo, machine: f.machine, runner: f.runner }}
                    onCount={setShown}
                  />
                ) : ids === null ? (
                  <Loading what="Loading the jobs" />
                ) : view === 'board' ? (
                  <RunsBoard
                    waiting={shownRuns.filter((r) => r.state === 'waiting')}
                    running={shownRuns.filter(
                      (r) => r.state === 'running' || r.state === 'failing',
                    )}
                    done={doneRuns}
                    doneTotal={
                      runState || !doneList || doneList.state !== 'ready'
                        ? 0
                        : doneList.data.total
                    }
                  />
                ) : shownRuns.length > 0 ? (
                  <LiveTimeline running={shownRuns} t={t} />
                ) : (
                  <Pane title="Timeline" count={0}>
                    <Empty title={WORDS.noLiveRun} />
                  </Pane>
                )}
              </ViewFrame>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
