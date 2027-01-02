// CRSP732 (WP-A; prototype `reporting11.JobsHistoryScreen`): the jobs that finished, newest first, filtered by result,
// repository, machine and runner. The controller sends the newest 100 of a filter; the lead says how many match in all.
// A row opens its steps on a clock. Kept from the old History page, in the one More section: how far back to look and
// the CSV export of every job that matches (the search box sits in the filter bar). CRSP770: the Jobs top (title line,
// Live/History/Issues tabs), the filters in the page's control row, the one job list (a row opens the job's page) and the
// empty wording inside the pane.
import { matchesRunsOn, runsOnDef, runsOnFilterOf } from '../../common/runsOn';
import { usePoolFilters as useListFilters } from '../../common/poolFilters';
import {
  Empty,
  ExportButton,
  FilterBar,
  MoreSection,
  Page,
  ViewFrame,
  SelectField,
  Text,
} from '@snap/ui';
import { useMemo, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { Load } from '../../../common';
import {
  FRAME_WORDS,
  Reloadable,
  repoDef,
  doneStateDef,
  useWhereDefs,
} from '../../common/listParts';
import { useFinishedJobs } from '../../common/model/hooks';
import {
  listFilterOf,
  plural,
  useJobsExportQuery,
  useRepoNames,
} from '../../common/model/lists';
import { doneStateOf } from '../../common/poolFilters';
import { JobsByRun } from '../../common/runJobs';
import { WORDS } from '../../common/words';
import { ShowSwitch } from '../../common/showSwitch';
import { JobsTop } from './jobsTop';
import { jobsCsv } from './jobsCsv';

const RANGES = [
  { value: '90', label: 'The last 90 days' },
  { value: '30', label: 'The last 30 days' },
  { value: '7', label: 'The last 7 days' },
  { value: '1', label: 'Today' },
];
const NO_EXPORT = 'No job matches, so there is nothing to export.';
const DAY = 86_400;

export function JobsHistoryView() {
  return <Reloadable>{(reload) => <JobsHistory reload={reload} />}</Reloadable>;
}

function JobsHistory({ reload }: { reload: () => void }) {
  const client = useClient();
  const [f, setF] = useListFilters();
  const result = doneStateOf(f.state ?? '', true);
  const [days, setDays] = useState('90');
  // The window starts at the beginning of a UTC day, so it is the same on every render (a moving start would ask again each time).
  const from = useMemo(
    () => Math.floor(Date.now() / 1000 / DAY) * DAY - (Number(days) - 1) * DAY,
    [days],
  );
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  // LOOK281: the State buttons count every result, so the list is read without the result and narrowed here.
  const filter = listFilterOf({ ...f, result: '' }, { from });
  const finished = useFinishedJobs(filter);
  const { query } = useJobsExportQuery({ ...f, result }, from);

  const exportAll = async () => {
    const rows: Schemas['Job'][] = [];
    let cursor: string | undefined;
    do {
      const page = await unwrap(
        client.GET('/api/v1/jobs', {
          params: { query: { ...query, limit: 100, ...(cursor ? { cursor } : {}) } },
        }),
      );
      rows.push(...page.items);
      cursor = page.next_cursor;
    } while (cursor);
    return jobsCsv(rows);
  };

  return (
    <Page>
      <JobsTop />
      <Load result={finished} what="finished jobs" reload={reload}>
        {({ rows: all, total }) => {
          const on = runsOnFilterOf(f.on);
          const here = all.filter((j) => matchesRunsOn(j.view.def.runsOn, on));
          const rows = result ? here.filter((j) => j.state === result) : here;
          const defs = [
            doneStateDef(result, here, true),
            repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
            ...where,
            runsOnDef(
              f.on,
              all.map((j) => j.view.def.runsOn),
            ),
          ];
          return (
            <>
              <ViewFrame
                title="Finished jobs"
                count={rows.length}
                filters={defs}
                words={FRAME_WORDS}
                switcher={<ShowSwitch value="jobs" />}
                controls={
                  <FilterBar
                    label="Finished jobs"
                    search={{
                      value: f.q ?? '',
                      onChange: (v) => setF('q', v),
                      label: 'Search jobs',
                      placeholder:
                        'Search, or repo: job: branch: machine: result: label:',
                      // Component 67: focus starts in the search box when the list opens.
                      autoFocus: true,
                    }}
                    filters={defs}
                    onChange={setF}
                    fold={false}
                    count={`${plural(rows.length, 'job', 'jobs')}, newest first, of ${total}`}
                  />
                }
              >
                {rows.length === 0 ? (
                  <Empty title={WORDS.noFinishedJob} />
                ) : (
                  <JobsByRun caption="Finished jobs" jobs={rows} time="history" />
                )}
              </ViewFrame>
              <MoreSection>
                <SelectField
                  label="How far back"
                  value={days}
                  onChange={setDays}
                  choices={RANGES}
                />
                <Text>
                  The file holds every job that matches the search and filters, {total}{' '}
                  rows.
                </Text>
                <ExportButton
                  what="job history"
                  label="Export as CSV"
                  primary
                  disabled={total === 0}
                  reason={NO_EXPORT}
                  run={exportAll}
                />
              </MoreSection>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
