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
} from '@snap/ui';
import { useState } from 'react';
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
import { RunsTimeline } from '../../common/runsTimeline';
import { JobsTabs, runsPictureOf, useJobsView } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { WORDS } from '../../common/words';
import { JobIssuesPanes } from './JobsIssuesPage';
import { JobsTop, useJobIssues } from './jobsTop';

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
  const view = useJobsView();
  const issues = useJobIssues();
  const [shown, setShown] = useState<number | undefined>(undefined);
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveJobs(listFilterOf(f));
  const jobState = f.state ?? '';
  const picture = runsPictureOf(view);
  const failedCount = issues ? issues.stuck.length + issues.failed.length : 0;
  return (
    <Page>
      <JobsTop />
      <Load result={live} what="jobs" reload={reload}>
        {({ rows }) => {
          const items = rows
            .filter((j) => !jobState || jobState === 'failed' || j.state === jobState)
            .sort(
              (a, b) => Number(b.state === 'running') - Number(a.state === 'running'),
            );
          return (
            <>
              <JobsTabs current={view} />
              <PageControls>
                <FilterBar
                  label="Jobs"
                  filters={[
                    ...(picture
                      ? []
                      : [
                          {
                            id: 'state',
                            label: 'State',
                            kind: 'chips' as const,
                            allLabel: 'All',
                            value: jobState,
                            options: [
                              { value: 'running', label: 'Running' },
                              { value: 'waiting', label: 'Waiting' },
                              {
                                value: 'failed',
                                label: `Failed ${failedCount}`,
                                ...(failedCount ? { tone: 'problem' as const } : {}),
                              },
                            ],
                          },
                        ]),
                    repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
                    ...where,
                  ]}
                  onChange={setF}
                  fold={false}
                  count={
                    picture
                      ? shown === undefined
                        ? ''
                        : plural(shown, 'job', 'jobs')
                      : jobState === 'failed'
                        ? plural(failedCount, 'job', 'jobs')
                        : plural(items.length, 'job', 'jobs')
                  }
                />
              </PageControls>
              {picture ? (
                <VisualBody
                  visual={picture.visual}
                  view={picture.inner}
                  where={{ repo: f.repo, machine: f.machine, runner: f.runner }}
                  onCount={setShown}
                />
              ) : jobState === 'failed' ? (
                <JobIssuesPanes />
              ) : (
                <Pane title="Active jobs" count={items.length}>
                  {items.length === 0 ? (
                    <Empty title={WORDS.noLiveJob} />
                  ) : (
                    <ActiveJobsTimeline items={items} t={t} />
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
