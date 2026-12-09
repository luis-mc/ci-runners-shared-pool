// CRSP735 WP-C2 (prototype `pool11.Recommendations`): the recommendations of a runner or a machine as one table. The page
// passes what `useRecommendations` returned (hidden when there is none); the machine pages use the same part.
import { Table, TextLink, type Column } from '@snap/ui';
import type { Recommendation } from './model/seams';

export function Recommendations({ items }: { items: readonly Recommendation[] }) {
  const columns: Column<Recommendation>[] = [
    { id: 'what', header: 'Recommendation', grow: 3, wrap: true, cell: (a) => a.text },
    {
      id: 'open',
      header: 'Where',
      cell: (a) =>
        a.action ? <TextLink to={a.action.to}>{a.action.label}</TextLink> : '',
    },
  ];
  return (
    <Table
      caption="Recommendations"
      columns={columns}
      rows={items}
      rowKey={(a) => a.id}
    />
  );
}
