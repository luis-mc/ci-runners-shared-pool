// CRSP732 (WP-A; prototype `reporting11.JobsHistoryScreen`): the jobs that finished, newest first, filtered by result,
// repository, machine and runner. The controller sends the newest 100 of a filter; the lead says how many match in all.
// A row opens its steps on a clock. Kept from the old History page, in the one More section: how far back to look and
// the CSV export of every job that matches (the search box sits in the filter bar).
import {
  ExportButton,
  FilterBar,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  SelectField,
  Table,
  Text,
} from '@crsp/ui';
import { useMemo, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { Load } from '../../../common';
import { JobDetail, jobColumns } from '../../common/JobRows';
import { JOBS_HISTORY, JOBS_LIVE } from '../../common/links';
import {
  HistorySwitch,
  Reloadable,
  repoDef,
  resultDef,
  useListFilters,
  useWhereDefs,
} from '../../common/listParts';
import { useFinishedJobs } from '../../common/model/hooks';
import {
  listFilterOf,
  plural,
  useJobsExportQuery,
  useRepoNames,
} from '../../common/model/lists';
import { WORDS } from '../../common/words';
import { jobsCsv } from './jobsCsv';

const RANGES = [
  { value: '90', label: 'The last 90 days' },
  { value: '30', label: 'The last 30 days' },
  { value: '7', label: 'The last 7 days' },
  { value: '1', label: 'Today' },
];
const NO_EXPORT = 'No job matches, so there is nothing to export.';
const DAY = 86_400;

export function JobsHistoryPage() {
  return <Reloadable>{(reload) => <JobsHistory reload={reload} />}</Reloadable>;
}

function JobsHistory({ reload }: { reload: () => void }) {
  const client = useClient();
  const [f, setF] = useListFilters();
  const [days, setDays] = useState('90');
  // The window starts at the beginning of a UTC day, so it is the same on every render (a moving start would ask again each time).
  const from = useMemo(
    () => Math.floor(Date.now() / 1000 / DAY) * DAY - (Number(days) - 1) * DAY,
    [days],
  );
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const filter = listFilterOf(f, { from });
  const finished = useFinishedJobs(filter);
  const { query } = useJobsExportQuery(f, from);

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
      <HistorySwitch live={JOBS_LIVE} history={JOBS_HISTORY} now="history" />
      <Load result={finished} what="finished jobs" reload={reload} heading="Jobs history">
        {({ rows, total }) => (
          <>
            <PageHeader
              title="Jobs history"
              lead={`The latest jobs that finished, newest first (${total} in all${total > rows.length ? `, the newest ${rows.length} shown` : ''}). A row opens its steps on its clock.`}
            />
            <FilterBar
              label="Finished jobs"
              search={{
                value: f.q ?? '',
                onChange: (v) => setF('q', v),
                label: 'Search jobs',
                placeholder: 'Search, or repo: job: branch: machine: result: label:',
                // Component 67: focus starts in the search box when the list opens.
                autoFocus: true,
              }}
              filters={[
                resultDef(f.result ?? '', true),
                repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []),
                ...where,
              ]}
              onChange={setF}
              count={plural(rows.length, 'job', 'jobs')}
            />
            <Pane title="Finished jobs" count={rows.length}>
              {rows.length === 0 ? (
                <Message tone="note" dismissible={false}>
                  {WORDS.noFinishedJob}
                </Message>
              ) : (
                <Table
                  caption="Finished jobs"
                  columns={jobColumns(true)}
                  rows={rows}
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
            </Pane>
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
        )}
      </Load>
    </Page>
  );
}
