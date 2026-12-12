// LOOK177: "Disks": one row for each drive, the roles merged (`C:\ - system, crsp data, Docker`), with the free space
// as a meter, the size, the days until it is full and what Docker uses. A value the machine did not report reads
// unknown, never a number.
import {
  Meter,
  Pane,
  Table,
  Text,
  formatNumber,
  formatPercent,
  formatSize,
  type Column,
} from '@snap/ui';
import type { Schemas } from '../../../api/api';
import { dockerBytes, unknownOn } from '../machineHealth';
import { mergeDrives, type DriveRow } from './machineView';

const WARN_USED = 85;
const BAD_USED = 92;

function columns(os: string, docker: number | undefined): Column<DriveRow>[] {
  return [
    { id: 'disk', header: 'Disk', cell: (d) => d.name, grow: 2 },
    {
      id: 'free',
      header: 'Free',
      cell: (d) =>
        d.free === undefined || d.freePct === undefined || d.total === undefined ? (
          unknownOn(os)
        ) : (
          <Meter
            label={`${d.name} used`}
            value={100 - d.freePct}
            warnAt={WARN_USED}
            badAt={BAD_USED}
            text={`${formatSize(d.free)} free (${formatPercent(d.freePct)})`}
          />
        ),
    },
    {
      id: 'size',
      header: 'Size',
      cell: (d) => (d.total === undefined ? unknownOn(os) : formatSize(d.total)),
    },
    {
      id: 'days',
      header: 'Days until full',
      cell: (d) =>
        d.days !== undefined
          ? formatNumber(d.days, d.days < 10 ? 1 : 0)
          : (d.note ?? (d.free === undefined ? unknownOn(os) : 'not enough samples yet')),
    },
    {
      id: 'docker',
      header: 'Docker in use',
      cell: (d) =>
        d.hasDocker ? (docker === undefined ? unknownOn(os) : formatSize(docker)) : '',
    },
  ];
}

export function DisksPane({
  health,
  os,
}: {
  health: Schemas['MachineHealth'] | undefined;
  os: string;
}) {
  const drives = mergeDrives(health?.volumes ?? []);
  return (
    <Pane title="Disks" count={drives.length}>
      {drives.length === 0 ? (
        <Text>{unknownOn(os)}</Text>
      ) : (
        <Table
          caption="Disks of this machine"
          columns={columns(os, dockerBytes(health))}
          rows={drives}
          rowKey={(d) => d.key}
        />
      )}
    </Pane>
  );
}
