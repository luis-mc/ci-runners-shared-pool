// CRSP732 (WP-A; prototype `reporting11.RunsLiveScreen`): the runs that wait or run, as a list, as a timeline or as the
// layout's own picture. A repository filter narrows them; the machine and runner filters are not offered here because
// the runs list cannot say where a run's jobs ran (they stay on Jobs). A row opens its facts and its jobs on a clock.
import {
  FilterBar,
  Freshness,
  Loading,
  Message,
  Page,
  PageHeader,
  Pane,
  Table,
  useLayout,
  useNow,
} from '@crsp/ui';
import { VISUALS } from '@crsp/ui/visuals';
import { Load } from '../../../common';
import { clock } from '../../common/format';
import {
  HistorySwitch,
  Reloadable,
  repoDef,
  useListFilters,
} from '../../common/listParts';
import { RUNS_HISTORY, RUNS_LIVE } from '../../common/links';
import { useLiveRuns, useRunsWithJobs } from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import type { RunView } from '../../common/model/types';
import { RunDetail, runColumns } from '../../common/RunRows';
import { RunPicker, RunsTimeline, usePickedRuns } from '../../common/runsTimeline';
import { ViewSwitch, useView } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { WORDS, runLabel } from '../../common/words';

function PickedTimeline({ running, t }: { running: readonly RunView[]; t: number }) {
  const [picked, setPicked] = usePickedRuns(running);
  const shown = running.filter((r) => picked.includes(r.def.id));
  const withJobs = useRunsWithJobs(shown);
  return (
    <Pane title="Timeline" count={shown.length}>
      <RunPicker runs={running} picked={picked} onPick={setPicked} />
      {shown.length === 0 ? (
        <Message tone="note" dismissible={false}>
          {WORDS.noPickedRun}
        </Message>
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

export function RunsLivePage() {
  return <Reloadable>{(reload) => <RunsLive reload={reload} />}</Reloadable>;
}

function RunsLive({ reload }: { reload: () => void }) {
  const t = useNow() / 1000;
  const layout = useLayout();
  const visual = (
    VISUALS as Record<string, (typeof VISUALS)[keyof typeof VISUALS] | undefined>
  )[layout.slug];
  const [view, setView] = useView(['list', 'timeline', 'visual']);
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const live = useLiveRuns(listFilterOf(f));
  return (
    <Page>
      <Load result={live} what="runs" reload={reload} heading="Runs">
        {({ rows: running }) => {
          const failing = running.filter((r) => r.state === 'failing').length;
          const waiting = running.filter((r) => r.state === 'waiting').length;
          return (
            <>
              <PageHeader
                title="Runs"
                lead={`${plural(running.length, 'run', 'runs')} going now${waiting ? `, ${waiting} waiting for a runner` : ''}${failing ? `, ${failing} with a failed job` : ''}. A row opens its jobs on a clock.`}
              />
              <HistorySwitch live={RUNS_LIVE} history={RUNS_HISTORY} now="live" />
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
                    label="Runs"
                    filters={[
                      repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
                    ]}
                    onChange={setF}
                    count={plural(running.length, 'run', 'runs')}
                  />
                  {running.length === 0 ? (
                    <Message tone="note">{WORDS.noLiveRun}</Message>
                  ) : view === 'timeline' ? (
                    <PickedTimeline running={running} t={t} />
                  ) : (
                    <Table
                      title="Going now"
                      caption="Runs that wait or run now"
                      columns={runColumns(false)}
                      rows={running}
                      rowKey={(r) => String(r.def.id)}
                      rowLabel={(r) => runLabel(r.def)}
                      fold="lines"
                      detail={{
                        label: WORDS.jobs,
                        rowOpen: true,
                        render: (r) => <RunDetail run={r} />,
                      }}
                    />
                  )}
                </>
              )}
            </>
          );
        }}
      </Load>
    </Page>
  );
}
