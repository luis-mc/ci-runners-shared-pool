// CRSP732 (WP-A; prototype `reporting11.RunsHistoryScreen`): the runs that finished, newest first, filtered by result and
// repository. The controller sends the newest 100 of a filter; the lead says how many match in all. A row opens its facts
// and its jobs on a clock. Workflow and actor filters appear when the controller can filter on them (CRSP729/730).
// CRSP770 (owner 08 Dec): the prototype's title line (counts, live mark), Live/History tabs, the filters in the page's
// control row, the one run list (a row opens the run's page) and the empty wording inside the pane.
import { Empty, FilterBar, Page, PageControls, PageHeader, Pane, useNow } from '@snap/ui';
import { Load } from '../../../common';
import {
  HistorySwitch,
  Reloadable,
  repoDef,
  resultDef,
  useListFilters,
  useNoCrumbs,
} from '../../common/listParts';
import { RUNS_HISTORY, RUNS_LIVE } from '../../common/links';
import { useFinishedRuns } from '../../common/model/hooks';
import { listFilterOf, useRepoNames } from '../../common/model/lists';
import { useRunTextFilters } from '../../common/model/seams';
import { RunJobsTable } from '../../common/runJobs';
import { fact, liveAt } from '../../common/titleLine';
import { TOP_WORDS, WORDS } from '../../common/words';

export function RunsHistoryPage() {
  return <Reloadable>{(reload) => <RunsHistory reload={reload} />}</Reloadable>;
}

function RunsHistory({ reload }: { reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const text = useRunTextFilters();
  const finished = useFinishedRuns(
    listFilterOf(f, f.workflow ? { workflow: f.workflow } : {}),
  );
  const choices = (names: readonly string[]) =>
    names.map((n) => ({ value: n, label: n }));
  return (
    <Page>
      <Load result={finished} what="finished runs" reload={reload} heading="Runs">
        {({ rows, total }) => {
          const past = rows.filter(
            (r) =>
              (!f.workflow || r.def.workflow === f.workflow) &&
              (!f.actor || r.def.actor === f.actor),
          );
          return (
            <>
              <PageHeader
                title="Runs"
                facts={[
                  fact(total, TOP_WORDS.finished),
                  fact(
                    rows.filter((r) => r.state === 'failed').length,
                    TOP_WORDS.failed,
                    'danger',
                  ),
                ]}
                live={liveAt(t)}
              />
              <HistorySwitch
                live={RUNS_LIVE}
                history={RUNS_HISTORY}
                label="Runs sections"
              />
              <PageControls>
                <FilterBar
                  label="Finished runs"
                  filters={[
                    resultDef(f.result ?? '', false),
                    repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
                    ...(text
                      ? [
                          {
                            id: 'workflow',
                            label: 'Workflow',
                            value: f.workflow ?? '',
                            allLabel: 'Every workflow',
                            options: choices(text.workflows),
                          },
                          {
                            id: 'actor',
                            label: 'Started by',
                            value: f.actor ?? '',
                            allLabel: 'Anyone',
                            options: choices(text.actors),
                          },
                        ]
                      : []),
                  ]}
                  onChange={setF}
                  fold={false}
                  count={`${past.length} of ${total} runs`}
                />
              </PageControls>
              <Pane title="Finished runs" count={past.length}>
                {past.length === 0 ? (
                  <Empty title={WORDS.noFinishedRun} />
                ) : (
                  <RunJobsTable caption="Finished runs" runs={past} time="history" />
                )}
              </Pane>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
