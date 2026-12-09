// The parts of the old Registry screen the Images page keeps (CRSP768, D346): the budget card of one kind of image
// and the recommendations table. The images list moved to the Images tab, the budgets to Retention.
import {
  Card,
  Cut,
  Empty,
  Facts,
  LevelBar,
  MeterList,
  Stack,
  Table,
  Tag,
  formatNumber,
  formatSize,
  type Column,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import {
  decidedBy,
  recommendationTitle,
  recommendationTo,
  type Recommendation,
} from './words';

type Budget = Schemas['RegistryBudget'];

/** What crsp would delete or replace, and who decides (REG5 R5.37); Open goes to the image or the budgets. */
export function Recommendations({ items }: { items: readonly Recommendation[] }) {
  const cols: Column<Recommendation>[] = [
    {
      id: 'what',
      header: 'Recommendation',
      cell: (r) => <Cut>{recommendationTitle(r)}</Cut>,
      title: (r) => recommendationTitle(r),
      kind: 'grow',
    },
    { id: 'saves', header: 'Frees', cell: (r) => formatSize(r.frees_bytes), kind: 'fit' },
    {
      id: 'who',
      header: 'Decided by',
      cell: (r) => <Tag>{decidedBy(r)}</Tag>,
      kind: 'fit',
    },
  ];
  return items.length === 0 ? (
    <Empty title="Nothing to recommend. The registry is within its budgets." />
  ) : (
    <Table
      caption="Recommendations"
      columns={cols}
      rows={items}
      rowKey={(r) => r.id}
      oneLine
      action={{
        label: 'Open',
        to: (r) => recommendationTo(r),
        name: (r) => recommendationTitle(r),
      }}
    />
  );
}

export function BudgetCard({
  title,
  budget,
  count,
}: {
  title: string;
  budget: Budget;
  count: number;
}) {
  return (
    <Card title={title}>
      <Stack gap="tight">
        <MeterList>
          <LevelBar
            label={title}
            value={budget.used_bytes}
            max={Math.max(budget.limit_bytes, 1)}
            text={`${formatSize(budget.used_bytes)} of ${formatSize(budget.limit_bytes)}${budget.over ? ', over the budget' : ''}`}
          />
        </MeterList>
        <Facts
          items={[
            { name: 'Images', value: formatNumber(count) },
            { name: 'Shared layers', value: formatSize(budget.shared_bytes) },
          ]}
        />
      </Stack>
    </Card>
  );
}
