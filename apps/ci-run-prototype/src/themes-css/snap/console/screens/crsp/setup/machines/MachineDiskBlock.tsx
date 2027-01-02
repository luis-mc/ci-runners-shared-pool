// CRSP944 (design CRSP950 row 13): the disk of one machine. The drives, what crsp uses per group against its limit, the
// Docker split, and the repositories behind work areas and caches (folded). One action: clear a repository's cache.
import {
  Button,
  CardGrid,
  FactGrid,
  Message,
  Pane,
  Stack,
  Table,
  Text,
  formatDateTime,
  formatPercent,
  formatSize,
  type Column,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { modelGet, modelPost } from '../../../runnermodel/api';
import { mergeDrives } from '../../../pool/machine/machineView';
import { MACHINE_ONE_WORDS as M } from '../../../runnermodel/words';
import { DISK_WORDS as W } from './words944';

export interface DiskUse {
  vm: { vm: boolean; host: string; wsl: boolean };
  docker: boolean;
  state?: 'ok' | 'low' | 'home_full' | 'unknown';
  read_at?: string;
  groups?: { id: string; used: number; limit?: number }[];
  total?: { used: number; limit: number };
  other?: number;
  free?: number;
  keep_free?: number;
  split?: { id: string; ours: number; other: number }[];
  repositories?: { name: string; work: number; cache: number; work_limit: number }[];
}

export function useDiskUse(id: string, rev = 0) {
  const client = useClient();
  const [tick, setTick] = useState(0);
  // The console gets this over its live stream; the demo reads again every 2 s.
  useEffect(() => {
    const i = setInterval(() => setTick((n) => n + 1), 2000);
    return () => clearInterval(i);
  }, []);
  const q = useLoad(
    () => modelGet<DiskUse>(client, `/api/v1/machines/${id}/disk-use`),
    [client, id],
    [rev, tick],
  );
  return q.result.state === 'ready' ? q.result.data : undefined;
}

/** Why new jobs wait, or nothing. The same words on the Overview and in the block. */
export function diskHold(d: DiskUse | undefined): string | undefined {
  if (d?.state === 'low') return W.low(formatSize(d.free ?? 0));
  if (d?.state === 'unknown') return W.unknown;
  const r = d?.repositories?.find((x) => x.work > x.work_limit);
  if (d?.state === 'home_full' && r) return W.homeFull(r.name, formatSize(r.work));
  return undefined;
}

interface Row {
  id: string;
  name: string;
  holds: string;
}

export function MachineDiskBlock({
  machineId,
  health,
}: {
  machineId: string;
  health: Schemas['MachineHealth'] | undefined;
}) {
  const client = useClient();
  const [rev, setRev] = useState(0);
  const [busy, setBusy] = useState<string | undefined>(undefined);
  const d = useDiskUse(machineId, rev);
  const drives = mergeDrives(health?.volumes ?? []).filter(
    (v) => v.free !== undefined && v.total !== undefined,
  );
  const hold = diskHold(d);
  // A disk that is low says the same free figure in the line and in the message.
  const shownDrives =
    d?.state === 'low'
      ? drives.map((v) => ({
          ...v,
          free: d.free ?? 0,
          freePct: ((d.free ?? 0) / (v.total ?? 1)) * 100,
        }))
      : drives;
  const clear = async (repository: string) => {
    setBusy(repository);
    await new Promise((r) => setTimeout(r, 1200));
    await modelPost(client, `/api/v1/machines/${machineId}/disk-use/clear`, {
      repository,
    });
    setBusy(undefined);
    setRev((n) => n + 1);
  };
  const size = (n: number | undefined) => formatSize(n ?? 0);
  const rows: Row[] = !d?.docker
    ? []
    : [
        ...(d.groups ?? []).map((x) => ({
          id: x.id,
          name: W.group[x.id] ?? x.id,
          holds:
            x.limit === undefined
              ? W.usedNoLimit(size(x.used))
              : W.usedOf(size(x.used), size(x.limit)),
        })),
        {
          id: 'total',
          name: W.total,
          holds: W.usedOf(size(d.total?.used), size(d.total?.limit)),
        },
        { id: 'other', name: W.other, holds: size(d.other) },
      ];
  const cols: Column<Row>[] = [
    { id: 'name', header: W.colGroup, cell: (r) => r.name, line: 1 },
    { id: 'used', header: W.colUsed, cell: (r) => r.holds, line: 2, end: true },
  ];
  type Part = NonNullable<DiskUse['split']>[number];
  const partCols: Column<Part>[] = [
    { id: 'part', header: W.colPart, cell: (r) => W.part[r.id] ?? r.id, line: 1 },
    {
      id: 'used',
      header: W.colUsed,
      cell: (r) => W.parts(size(r.ours), size(r.other)),
      line: 2,
      end: true,
    },
  ];
  type Repo = NonNullable<DiskUse['repositories']>[number];
  const repoCols: Column<Repo>[] = [
    { id: 'repo', header: W.colRepo, cell: (r) => r.name, line: 1 },
    {
      id: 'holds',
      header: W.colUsed,
      cell: (r) => W.repoHolds(size(r.work), size(r.cache)),
      line: 2,
    },
    {
      id: 'clear',
      header: '',
      line: 2,
      cell: (r) => (
        <Button
          kind="default"
          onPress={() => void clear(r.name)}
          busy={busy === r.name}
          busyLabel={W.clearing}
          disabled={r.cache === 0}
        >
          {W.clearShort}
        </Button>
      ),
    },
  ];
  return (
    <Pane title={d?.docker ? W.title : M.diskTitle} id="disk">
      <Stack>
        {hold ? <Message tone="needs-you">{hold}</Message> : null}
        {drives.length === 0 ? (
          <Text>{M.diskUnknown}</Text>
        ) : (
          <FactGrid
            dense
            items={shownDrives.map((v) => ({
              name: v.name,
              value: M.diskFree(
                size(v.free),
                formatPercent(v.freePct ?? 0),
                size(v.total),
              ),
            }))}
          />
        )}
        {d?.docker ? (
          <>
            <CardGrid columns={2}>
              <Table
                caption={W.table}
                columns={cols}
                rows={rows}
                rowKey={(r) => r.id}
                fold="lines"
                compact
              />
              <Table
                caption={W.split}
                columns={partCols}
                rows={d.split ?? []}
                rowKey={(r) => r.id}
                fold="lines"
                compact
              />
            </CardGrid>
            <Pane
              title={W.repos}
              fold={{ summary: W.reposSummary(d.repositories?.length ?? 0) }}
            >
              <Table
                caption={W.repos}
                columns={repoCols}
                rows={d.repositories ?? []}
                rowKey={(r) => r.name}
                fold="lines"
                compact
              />
            </Pane>
            <Text tone="muted">
              {W.keep(size(d.keep_free))}{' '}
              {W.readAt(d.read_at ? formatDateTime(d.read_at) : '')} {M.diskAuto}
            </Text>
          </>
        ) : (
          <Text tone="muted">{M.diskAuto}</Text>
        )}
      </Stack>
    </Pane>
  );
}
