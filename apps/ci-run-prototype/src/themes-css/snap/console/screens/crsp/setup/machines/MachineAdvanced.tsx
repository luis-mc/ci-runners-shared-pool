// LOOK413 (owner D768, D771): Advanced. The few settings crsp works out itself, kept for the machine where crsp is wrong: the time to finish running jobs, the wait for the job-started hook, the CPU cap while someone uses the PC and
// the free disk to keep. One row each, with a row menu (no number keypad); each change saves at once with "Saved · Undo" (D770). The
// Docker disk compaction stays here too. Shared parts only; the words are in content.md.
import { Pane, RowMenu, Stack, Table, type Column } from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { CAPS, HOOK_WAIT_MAX } from '../../../machines/MachineLimits';
import { MachineDockerDiskSection } from '../../../machines/MachineDockerDisk';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { useMachineSave } from './useMachineSave';

type Machine = Schemas['Machine'];

interface Row {
  key: string;
  name: string;
  now: string;
  /** No menu: the row says why in its value. */
  fixed?: boolean;
  items: { value: string; label: string; current: boolean }[];
  pick: (value: string) => void;
}

const DRAIN = [5, 15, 30, 60, 120, 240];
const HOOK = [1, 2];
const FLOOR = [10, 20, 50, 100];

export function MachineAdvanced({ m, onChanged }: { m: Machine; onChanged: () => void }) {
  const session = useSession();
  const saver = useMachineSave(m, onChanged);
  const s = m.settings;
  const floorOff = m.policy?.disk_floor_off === true;
  const floor = s.disk_floor_gib || m.policy?.disk_floor_gib || 10;
  const cap = s.cpu_cap_pct ?? m.limits?.cpu_cap_in_use ?? 100;
  const capNo = m.os === 'macos' || m.policy?.cpu_cap_state === 'not_supported';
  const hook = s.gate_max_wait_minutes ?? HOOK_WAIT_MAX;
  const withNow = (list: number[], now: number) =>
    list.includes(now) ? list : [...list, now].sort((a, b) => a - b);
  const drain = s.drain_timeout_minutes ?? 30;
  const one = (
    what: string,
    body: Record<string, unknown>,
    undo: Record<string, unknown>,
  ) => saver.save(what, body, undo);
  const rows: Row[] = [
    {
      key: 'drain',
      name: W.advDrain,
      now: W.min(drain),
      items: withNow(DRAIN, drain).map((n) => ({
        value: String(n),
        label: W.min(n),
        current: n === drain,
      })),
      pick: (v) =>
        one(
          W.savedAdv(W.advDrain, W.min(Number(v))),
          { drain_timeout_minutes: Number(v) },
          { drain_timeout_minutes: drain },
        ),
    },
    {
      key: 'hook',
      name: W.advHook,
      now: W.min(hook),
      items: withNow(HOOK, hook).map((n) => ({
        value: String(n),
        label: W.min(n),
        current: n === hook,
      })),
      pick: (v) =>
        one(
          W.savedAdv(W.advHook, W.min(Number(v))),
          { gate_max_wait_minutes: Number(v) },
          { gate_max_wait_minutes: hook },
        ),
    },
    {
      key: 'cap',
      name: W.advCap,
      now: capNo ? W.advCapNone : W.pct(cap),
      fixed: capNo,
      items: CAPS.map((n) => ({ value: String(n), label: W.pct(n), current: n === cap })),
      pick: (v) =>
        one(
          W.savedAdv(W.advCap, W.pct(Number(v))),
          { cpu_cap_pct: Number(v) },
          { cpu_cap_pct: cap },
        ),
    },
    {
      key: 'floor',
      name: W.advFloor,
      now: floorOff ? W.advFloorOff : W.gb(floor),
      fixed: floorOff,
      items: withNow(FLOOR, floor).map((n) => ({
        value: String(n),
        label: W.gb(n),
        current: n === floor,
      })),
      pick: (v) =>
        one(
          W.savedAdv(W.advFloor, W.gb(Number(v))),
          { disk_floor_gib: Number(v) },
          { disk_floor_gib: floor },
        ),
    },
  ];
  const columns: Column<Row>[] = [
    { id: 'name', header: W.advColSetting, grow: 2, cell: (r) => r.name },
    { id: 'now', header: W.advColNow, cell: (r) => r.now },
    {
      id: 'change',
      header: W.advColChange,
      kind: 'fit',
      cell: (r) =>
        r.fixed ? null : (
          <RowMenu
            label={W.advChange}
            name={r.name}
            items={r.items}
            onPick={r.pick}
            disabled={!session.can('admin')}
            reason={session.whyNot('admin')}
          />
        ),
    },
  ];
  return (
    // LOOK459 (#430, D818): Settings pages never fold; Advanced shows its rows like the other panes.
    <Pane title={W.advTitle} id="advanced">
      <Stack>
        <Table
          caption={W.advIntro}
          columns={columns}
          rows={rows}
          rowKey={(r) => r.key}
          rowLabel={(r) => r.name}
        />
        {saver.note}
        <MachineDockerDiskSection m={m} onChanged={onChanged} />
      </Stack>
    </Pane>
  );
}
