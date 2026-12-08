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
  useNow,
} from '@crsp/ui';
import { Load } from '../../../common';
import {
  HistorySwitch,
  Reloadable,
  repoDef,
  useListFilters,
  useNoCrumbs,
  useWhereDefs,
} from '../../common/listParts';
import { RUNS_HISTORY, RUNS_LIVE } from '../../common/links';
import { useLiveJobs, useLiveRuns, useRunsWithJobs } from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import type { RunView } from '../../common/model/types';
import { RunJobsTable } from '../../common/runJobs';
import { RunPicker, RunsTimeline, usePickedRuns } from '../../common/runsTimeline';
import { fact, liveAt } from '../../common/titleLine';
import { ViewTabs, isVisualView, useLayoutVisual, useView } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { TOP_WORDS, WORDS } from '../../common/words';

function PickedTimeline({ running, t }: { running: readonly RunView[]; t: number }) {
  const [picked, setPicked] = usePickedRuns(running);
  const shown = running.filter((r) => picked.includes(r.def.id));
  const withJobs = useRunsWithJobs(shown);
  return (
    <Pane title="Timeline" count={shown.length}>
      <RunPicker runs={running} picked={picked} onPick={setPicked} />
      {shown.length === 0 ? (
        <Empty title={WORDS.noPickedRun} />
      ) : withJobs.state === 'ready' ? (
        <RunsTimeline runs={withJobs.data} t={t} />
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
  const visual = useLayoutVisual();
  const [view, setView] = useView();
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveRuns(listFilterOf({ ...(f.repo ? { repo: f.repo } : {}) }));
  const ids = useRunsWhere(f.machine ?? '', f.runner ?? '');
  const picture = isVisualView(view, visual);
  return (
    <Page>
      <Load result={live} what="runs" reload={reload} heading="Runs">
        {({ rows }) => {
          const running = ids ? rows.filter((r) => ids.has(r.def.id)) : rows;
          const failing = running.filter((r) => r.state === 'failing').length;
          const waiting = running.filter((r) => r.state === 'waiting').length;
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
              <HistorySwitch
                live={RUNS_LIVE}
                history={RUNS_HISTORY}
                label="Runs sections"
              />
              <PageControls>
                <ViewTabs value={view} onChange={setView} />
                {picture ? null : (
                  <FilterBar
                    label="Runs"
                    filters={[
                      repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
                      ...where,
                    ]}
                    onChange={setF}
                    fold={false}
                    count={plural(running.length, 'run', 'runs')}
                  />
                )}
              </PageControls>
              {picture && visual ? (
                <VisualBody visual={visual} view={view} />
              ) : ids === null ? (
                <Loading what="Loading the jobs" />
              ) : view === 'timeline' && running.length > 0 ? (
                <PickedTimeline running={running} t={t} />
              ) : (
                <Pane title="Going now" count={running.length}>
                  {running.length === 0 ? (
                    <Empty title={WORDS.noLiveRun} />
                  ) : (
                    <RunJobsTable
                      caption="Runs that wait or run now"
                      runs={running}
                      time="live"
                    />
                  )}
                </Pane>
              )}
            </>
          );
        }}
      </Load>
    </Page>
  );
}
