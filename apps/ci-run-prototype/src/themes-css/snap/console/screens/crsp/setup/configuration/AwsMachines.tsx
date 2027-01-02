// CRSP884: the AWS machines of the AWS tab: one row each, its name opens the machine's page, and a link adds one. Only while AWS
// is connected; a controller with no AWS machines shows the empty line and the link.
import { Message, Stack, Table, TextLink, type Column } from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { AWS_MACHINE_WORDS as W } from '../../../machines/awsMachineWords';

type Fleet = Schemas['AwsCloudMachines'];
type Row = Schemas['AwsCloudMachine'];

const COLUMNS: Column<Row>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (m) => <TextLink to={`/pool/machines/cloud/${m.id}`}>{m.name}</TextLink>,
  },
  { id: 'state', header: 'State', cell: (m) => W.state[m.state] ?? m.state },
  { id: 'size', header: 'Size', cell: (m) => m.type },
  {
    id: 'system',
    header: 'System',
    cell: (m) => (m.system === 'linux-arm64' ? 'Linux Arm64' : 'Linux x64'),
  },
];

export function AwsMachines({ fleet }: { fleet: Fleet }) {
  return (
    <Stack>
      {fleet.items.length > 0 ? (
        <Table
          caption={W.tableCaption}
          columns={COLUMNS}
          rows={fleet.items}
          rowKey={(m) => m.id}
          rowLabel={(m) => m.name}
          fold="lines"
        />
      ) : (
        <Message tone="note" dismissible={false}>
          {W.noMachines}
        </Message>
      )}
      <TextLink to="/pool/machines/add/aws">{W.addLink}</TextLink>
    </Stack>
  );
}
