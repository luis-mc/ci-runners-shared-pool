// CRSP732 (WP-A; prototype `reporting11.RunsHistoryScreen`): the runs that finished, newest first, filtered by result and
// repository. The controller sends the newest 100 of a filter; the lead says how many match in all. A row opens its facts
// and its jobs on a clock. Workflow and actor filters appear when the controller can filter on them (CRSP729/730).
import { FilterBar, Message, Page, PageHeader, Pane, Table } from '@crsp/ui';
import { Load } from '../../../common';
import {
  HistorySwitch,
  Reloadable,
  repoDef,
  resultDef,
  useListFilters,
} from '../../common/listParts';
import { RUNS_HISTORY, RUNS_LIVE } from '../../common/links';
import { useFinishedRuns } from '../../common/model/hooks';
import { listFilterOf, useRepoNames } from '../../common/model/lists';
import { useRunTextFilters } from '../../common/model/seams';
import { RunDetail, runColumns } from '../../common/RunRows';
import { WORDS, runLabel } from '../../common/words';

export function RunsHistoryPage() {
  return <Reloadable>{(reload) => <RunsHistory reload={reload} />}</Reloadable>;
}

function RunsHistory({ reload }: { reload: () => void }) {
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
      <HistorySwitch live={RUNS_LIVE} history={RUNS_HISTORY} now="history" />
      <Load result={finished} what="finished runs" reload={reload} heading="Runs history">
        {({ rows, total }) => {
          const past = rows.filter(
            (r) =>
              (!f.workflow || r.def.workflow === f.workflow) &&
              (!f.actor || r.def.actor === f.actor),
          );
          return (
            <>
              <PageHeader
                title="Runs history"
                lead={`The runs that finished, newest first${total > rows.length ? ` (${total} in all, the newest ${rows.length} shown)` : ` (${total})`}. A row opens its facts and its jobs on its clock.`}
              />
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
                count={`${past.length} of ${total} runs`}
              />
              <Pane title="Finished runs" count={past.length}>
                {past.length === 0 ? (
                  <Message tone="note" dismissible={false}>
                    {WORDS.noFinishedRun}
                  </Message>
                ) : (
                  <Table
                    caption="Finished runs"
                    columns={runColumns(true)}
                    rows={past}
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
              </Pane>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
