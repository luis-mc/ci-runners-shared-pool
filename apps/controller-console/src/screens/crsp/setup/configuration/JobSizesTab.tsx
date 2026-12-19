// Setup > Pool > Job sizes (LOOK460, owner D819); new file so the old Sizes and backends page (LOOK465's) stays untouched: the size classes and the cost table, both open (D818: settings pages never fold).
// The backends and the machines are not here: each machine's own page has them. A tab of Pool, drawn inside PoolServiceFrame.
import { Empty, Message, Pane, Section, Table, Tag, Text, type Column } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { Load } from '../../../common';
import { sizeWord } from '../../../repositories/JobSizes';
import { DemandSection } from '../../../insights/RepositoryPanes';

type Cost = Schemas['JobSizeCostRow'];
type ClassSize = Schemas['RunnerClassSize'];

/** The Size classes table (small to large), read from the runner classes (runners R5.53). */
function SizeClasses() {
  const client = useClient();
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/runner-classes')), []);
  if (result.state !== 'ready') return null;
  const columns: Column<ClassSize>[] = [
    { id: 'class', header: 'Class', cell: (c) => <Tag>{c.class}</Tag> },
    { id: 'cpus', header: 'CPU', cell: (c) => String(c.cpus) },
    { id: 'memory', header: 'Memory', cell: (c) => `${c.memory_gib} GiB` },
    { id: 'good_for', header: 'Good for', cell: (c) => c.good_for ?? '—', kind: 'grow' },
  ];
  return (
    <Section title="Size classes" count={result.data.classes.length}>
      <Text tone="muted">{`Preset: ${result.data.preset}. Add the label to runs-on, for example size-large.`}</Text>
      <Table
        caption="Size classes"
        columns={columns}
        rows={result.data.classes}
        rowKey={(c) => c.class}
      />
    </Section>
  );
}

const costColumns: Column<Cost>[] = [
  {
    id: 'kind',
    header: 'Kind',
    cell: (c) => (c.kind === 'framework' ? 'Test framework' : 'Service'),
    sort: (c) => c.kind,
  },
  { id: 'key', header: 'Name', cell: (c) => c.key, sort: (c) => c.key, kind: 'grow' },
  { id: 'class', header: 'Size', cell: (c) => sizeWord(c.class), sort: (c) => c.class },
  { id: 'cpu', header: 'CPU units', cell: (c) => String(c.cpu), sort: (c) => c.cpu },
  { id: 'gib', header: 'Memory (GiB)', cell: (c) => String(c.gib), sort: (c) => c.gib },
  {
    id: 'assumed',
    header: 'Basis',
    cell: (c) => (c.assumption ? 'Assumption' : 'Measured'),
    sort: (c) => String(c.assumption),
  },
];

/** The pool-wide cost table the job size guesses use (read-only). A link on a repository page opens this tab at #cost-table. */
function CostTable() {
  const client = useClient();
  const { result, reload } = useLoad(() => unwrap(client.GET('/api/v1/job-sizes')), []);
  return (
    <Load result={result} what="the cost table" reload={reload}>
      {(l) => (
        <Pane title="Cost table" count={l.cost_table.length} id="cost-table">
          <Message tone="note" dismissible={false}>
            Every row is an assumption until measured sizes replace it.
          </Message>
          {l.cost_table.length === 0 ? (
            <Empty title="The cost table is empty." />
          ) : (
            <Table
              caption="Cost table"
              columns={costColumns}
              rows={l.cost_table}
              rowKey={(c) => `${c.kind}-${c.key}`}
            />
          )}
        </Pane>
      )}
    </Load>
  );
}

export function JobSizesTab() {
  return (
    <>
      <SizeClasses />
      <CostTable />
      {/* D820: Demand stays on Job sizes, after the Cost table. */}
      <DemandSection />
    </>
  );
}
