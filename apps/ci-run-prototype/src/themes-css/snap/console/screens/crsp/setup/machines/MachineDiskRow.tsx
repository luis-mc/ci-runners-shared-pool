// LOOK413 (owner D771): the disks of the machine as one compact row each, in the Overview. crsp cleans old images and caches by itself when
// free space is low, and says so in the machine's Events ("Cleaned 14 GB of old images"). The "days until full" warns only when cleaning
// cannot help (less than the free disk to keep can be reclaimed); the free disk to keep is under Advanced.
import {
  FactGrid,
  Message,
  Pane,
  Stack,
  Text,
  formatNumber,
  formatPercent,
  formatSize,
} from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { dockerBytes } from '../../../pool/machineHealth';
import { mergeDrives } from '../../../pool/machine/machineView';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';

type Health = Schemas['MachineHealth'];

/** Under this much reclaimable (GB), cleaning cannot save a filling disk. */
export const CLEAN_HELPS_GB = 10;
/** A disk full within this many days is worth a warning when cleaning cannot help. */
export const FULL_SOON_DAYS = 30;

export function MachineDiskRow({
  health,
  os,
}: {
  health: Health | undefined;
  os: string;
}) {
  void os;
  const drives = mergeDrives(health?.volumes ?? []).filter(
    (d) => d.free !== undefined && d.total !== undefined,
  );
  const reclaimable =
    (health?.docker_use?.images_bytes ?? 0) +
    (health?.docker_use?.build_cache_bytes ?? 0);
  const cleanHelps =
    reclaimable >= CLEAN_HELPS_GB * 1024 ** 3 || dockerBytes(health) === undefined;
  const warn = drives.filter(
    (d) => d.days !== undefined && d.days < FULL_SOON_DAYS && !cleanHelps,
  );
  return (
    <Pane title={W.diskTitle} id="disk">
      <Stack>
        {drives.length === 0 ? (
          <Text>{W.diskUnknown}</Text>
        ) : (
          <FactGrid
            dense
            items={drives.map((d) => ({
              name: d.name,
              value: W.diskFree(
                formatSize(d.free ?? 0),
                formatPercent(d.freePct ?? 0),
                formatSize(d.total ?? 0),
              ),
            }))}
          />
        )}
        <Text tone="muted">{W.diskAuto}</Text>
        {warn.map((d) => (
          <Message key={d.key} tone="needs-you">
            {W.diskFull(Number(formatNumber(d.days ?? 0, 0)))}
          </Message>
        ))}
      </Stack>
    </Pane>
  );
}
