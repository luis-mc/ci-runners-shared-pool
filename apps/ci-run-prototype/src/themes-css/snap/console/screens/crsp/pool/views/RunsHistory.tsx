// CRSP732 (WP-A; prototype `reporting11.RunsHistoryScreen`): the runs that finished, newest first, filtered by result and
// repository. The controller sends the newest 100 of a filter; the lead says how many match in all. A row opens its facts
// and its jobs on a clock. Workflow and actor filters appear when the controller can filter on them (CRSP729/730).
// CRSP770 (owner 08 Dec): the prototype's title line (counts, live mark), Live/History tabs, the filters in the page's
// control row, the one run list (a row opens the run's page) and the empty wording inside the pane.
import { matchesRunsOn, runsOnDef, runsOnFilterOf } from '../../common/runsOn';
import { usePoolFilters as useListFilters } from '../../common/poolFilters';
import { Empty, FilterBar, Page, PageHeader, ViewFrame, useNow } from '@snap/ui';
import { Load } from '../../../common';
import {
  FRAME_WORDS,
  Reloadable,
  repoDef,
  doneStateDef,
  useNoCrumbs,
  useWhereDefs,
} from '../../common/listParts';
import { ShowSwitch } from '../../common/showSwitch';
import { useFinishedJobs, useFinishedRuns } from '../../common/model/hooks';
import { listFilterOf, useRepoNames } from '../../common/model/lists';
import { doneStateOf } from '../../common/poolFilters';
import { useRunTextFilters } from '../../common/model/seams';
import { RunJobsTable } from '../../common/runJobs';
import { fact, liveAt } from '../../common/titleLine';
import { TOP_WORDS, WORDS } from '../../common/words';

export function RunsHistoryView() {
  return <Reloadable>{(reload) => <RunsHistory reload={reload} />}</Reloadable>;
}

function RunsHistory({ reload }: { reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const [f, setF] = useListFilters();
  const result = doneStateOf(f.state ?? '', false);
  const repos = useRepoNames();
  const text = useRunTextFilters();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  // The runs list cannot say where a run's jobs ran: machine and runner narrow the runs to those with a finished job
  // there (read from the finished jobs), as Runs > Timeline does with the live ones.
  const there = useFinishedJobs(
    listFilterOf({
      ...(f.machine ? { machine: f.machine } : {}),
      ...(f.runner ? { runner: f.runner } : {}),
    }),
    500,
  );
  const ids =
    !f.machine && !f.runner
      ? undefined
      : there.state === 'ready'
        ? new Set(there.data.rows.map((j) => j.run.id))
        : null;
  const finished = useFinishedRuns(
    listFilterOf({ ...f, result: '', q: '' }, f.workflow ? { workflow: f.workflow } : {}),
  );
  const choices = (names: readonly string[]) =>
    names.map((n) => ({ value: n, label: n }));
  return (
    <Page>
      <Load result={finished} what="finished runs" reload={reload} heading="Runs">
        {({ rows, total }) => {
          const past = rows.filter(
            (r) =>
              matchesRunsOn(r.def.runsOn, runsOnFilterOf(f.on)) &&
              (!result || r.state === result) &&
              (ids === undefined || (ids !== null && ids.has(r.def.id))) &&
              (!f.workflow || r.def.workflow === f.workflow) &&
              (!f.actor || r.def.actor === f.actor),
          );
          const defs = [
            doneStateDef(result, rows, false),
            repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
            ...where,
            runsOnDef(
              f.on,
              rows.map((r) => r.def.runsOn),
            ),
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
          ];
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
              <ViewFrame
                title="Finished runs"
                count={past.length}
                filters={defs}
                words={FRAME_WORDS}
                switcher={<ShowSwitch value="runs" />}
                controls={
                  <FilterBar
                    label="Finished runs"
                    filters={defs}
                    onChange={setF}
                    fold={false}
                    count={`${past.length} of ${total} runs`}
                  />
                }
              >
                {past.length === 0 ? (
                  <Empty title={WORDS.noFinishedRun} />
                ) : (
                  <RunJobsTable caption="Finished runs" runs={past} time="history" />
                )}
              </ViewFrame>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
