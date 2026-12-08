// CRSP732 (WP-A; prototype `reporting11.JobsLiveScreen`): the jobs that run or wait, as a list, as a timeline or as the
// layout's own picture, filtered by state, repository, machine and runner. A row opens its facts and its steps on a clock;
// a name opens the job page. Kept from the old Now page, in the one More section: the timer alert and the busy runners
// the pool does not track.
import {
  FilterBar,
  Freshness,
  Loading,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  Table,
  useLayout,
  useNow,
} from '@crsp/ui';
import { VISUALS } from '@crsp/ui/visuals';
import { Load } from '../../../common';
import { useOverview } from '../../../pool/livePool';
import { TimerAlert, UntrackedBusyNotice } from '../../../pool/poolPanes';
import { clock } from '../../common/format';
import { JobDetail, jobColumns } from '../../common/JobRows';
import {
  HistorySwitch,
  Reloadable,
  repoDef,
  useListFilters,
  useWhereDefs,
} from '../../common/listParts';
import { JOBS_HISTORY, JOBS_LIVE } from '../../common/links';
import { useLiveJobs, useLiveRuns, useRunsWithJobs } from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import type { JobItem } from '../../common/model/types';
import { RunsTimeline } from '../../common/runsTimeline';
import { ViewSwitch, useView } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { WORDS } from '../../common/words';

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
  const layout = useLayout();
  const visual = (
    VISUALS as Record<string, (typeof VISUALS)[keyof typeof VISUALS] | undefined>
  )[layout.slug];
  const [view, setView] = useView(['list', 'timeline', 'visual']);
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveJobs(listFilterOf(f));
  const jobState = f.state ?? '';
  return (
    <Page>
      <Load result={live} what="jobs" reload={reload} heading="Jobs">
        {({ rows }) => {
          const items = rows
            .filter((j) => !jobState || j.state === jobState)
            .sort(
              (a, b) => Number(b.state === 'running') - Number(a.state === 'running'),
            );
          const running = items.filter((j) => j.state === 'running').length;
          return (
            <>
              <PageHeader
                title="Jobs"
                lead={`${running} ${running === 1 ? 'job runs' : 'jobs run'} now and ${items.length - running} ${items.length - running === 1 ? 'waits' : 'wait'} for a runner. A job opens its own page.`}
              />
              <HistorySwitch live={JOBS_LIVE} history={JOBS_HISTORY} now="live" />
              <Freshness at={clock(t)} by="runner" />
              <ViewSwitch
                value={view}
                onChange={setView}
                allowed={['list', 'timeline', 'visual']}
              />
              {view === 'visual' && visual ? (
                <VisualBody visual={visual} />
              ) : (
                <>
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
                    count={plural(items.length, 'job', 'jobs')}
                  />
                  {items.length === 0 ? (
                    <Message tone="note" dismissible={false}>
                      {WORDS.noLiveJob}
                    </Message>
                  ) : view === 'timeline' ? (
                    <Pane title="Active jobs" count={items.length}>
                      <ActiveJobsTimeline items={items} t={t} />
                    </Pane>
                  ) : (
                    <Table
                      title="Active jobs"
                      caption="Jobs that run or wait now"
                      columns={jobColumns(false)}
                      rows={items}
                      rowKey={(r) => r.job.id}
                      rowLabel={(r) => r.job.name}
                      fold="lines"
                      detail={{
                        label: 'Timeline',
                        rowOpen: true,
                        render: (r) => <JobDetail item={r} />,
                      }}
                    />
                  )}
                </>
              )}
              <LiveNotices />
            </>
          );
        }}
      </Load>
    </Page>
  );
}
