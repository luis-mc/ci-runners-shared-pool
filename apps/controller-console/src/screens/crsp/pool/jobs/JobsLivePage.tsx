// CRSP732 (WP-A), CRSP770 (prototype `reporting11.JobsLive`, owner 08 Dec): the jobs that run or wait. The Jobs top (title
// line, Live/History/Issues tabs), one view tab row (List, Timeline, the layout's pictures) with the filters on the same
// row (state, repository, machine, runner), and the one job list (a row opens the job's page). Kept from the old Now
// page, in the one More section: the timer alert and the busy runners the pool does not track.
import {
  Empty,
  FilterBar,
  Loading,
  Message,
  MoreSection,
  Page,
  PageControls,
  Pane,
  useNow,
} from '@crsp/ui';
import { Load } from '../../../common';
import { useOverview } from '../../../pool/livePool';
import { TimerAlert, UntrackedBusyNotice } from '../../../pool/poolPanes';
import {
  Reloadable,
  repoDef,
  useListFilters,
  useWhereDefs,
} from '../../common/listParts';
import { useLiveJobs, useLiveRuns, useRunsWithJobs } from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import type { JobItem } from '../../common/model/types';
import { JobsByRun } from '../../common/runJobs';
import { RunsTimeline } from '../../common/runsTimeline';
import { ViewTabs, isVisualView, useLayoutVisual, useView } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { WORDS } from '../../common/words';
import { JobsTop } from './jobsTop';

/** Every active job on one clock axis, grouped by its run: the same RunsTimeline as Runs > Timeline. */
function ActiveJobsTimeline({ items, t }: { items: readonly JobItem[]; t: number }) {
  const live = useLiveRuns();
  const ids = new Set(items.map((i) => i.run.id));
  const runs =
    live.state === 'ready' ? live.data.rows.filter((r) => ids.has(r.def.id)) : [];
  const withJobs = useRunsWithJobs(runs);
  const keep = new Set(items.map((i) => i.id));
  if (live.state === 'failed' || withJobs.state === 'failed')
    return <Message tone="problem">The active jobs could not be read.</Message>;
  if (live.state !== 'ready' || withJobs.state !== 'ready')
    return <Loading what="Loading the jobs" />;
  return (
    <RunsTimeline
      runs={withJobs.data}
      t={t}
      keep={(j) => keep.has(j.def.id)}
      label="Active jobs"
      emptyText={WORDS.noLiveJob}
    />
  );
}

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

export function JobsLivePage() {
  return <Reloadable>{(reload) => <JobsLive reload={reload} />}</Reloadable>;
}

function JobsLive({ reload }: { reload: () => void }) {
  const t = useNow() / 1000;
  const visual = useLayoutVisual();
  const [view, setView] = useView();
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveJobs(listFilterOf(f));
  const jobState = f.state ?? '';
  const picture = isVisualView(view, visual);
  return (
    <Page>
      <JobsTop />
      <Load result={live} what="jobs" reload={reload}>
        {({ rows }) => {
          const items = rows
            .filter((j) => !jobState || j.state === jobState)
            .sort(
              (a, b) => Number(b.state === 'running') - Number(a.state === 'running'),
            );
          return (
            <>
              <PageControls>
                <ViewTabs value={view} onChange={setView} />
                {picture ? null : (
                  <FilterBar
                    label="Active jobs"
                    filters={[
                      {
                        id: 'state',
                        label: 'State',
                        kind: 'chips',
                        allLabel: 'All',
                        value: jobState,
                        options: [
                          { value: 'running', label: 'Running' },
                          { value: 'waiting', label: 'Waiting' },
                        ],
                      },
                      repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
                      ...where,
                    ]}
                    onChange={setF}
                    fold={false}
                    count={plural(items.length, 'job', 'jobs')}
                  />
                )}
              </PageControls>
              {picture && visual ? (
                <VisualBody visual={visual} view={view} />
              ) : (
                <Pane title="Active jobs" count={items.length}>
                  {items.length === 0 ? (
                    <Empty title={WORDS.noLiveJob} />
                  ) : view === 'timeline' ? (
                    <ActiveJobsTimeline items={items} t={t} />
                  ) : (
                    <JobsByRun
                      caption="Jobs that run or wait now"
                      jobs={items}
                      time="live"
                    />
                  )}
                </Pane>
              )}
              <LiveNotices />
            </>
          );
        }}
      </Load>
    </Page>
  );
}
