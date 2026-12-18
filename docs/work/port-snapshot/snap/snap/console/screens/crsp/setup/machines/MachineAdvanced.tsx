// LOOK413 (owner D768, D771): Advanced. The few settings crsp works out itself, kept for the machine where crsp is wrong: the exact
// CPUs and memory for jobs, the time to finish running jobs, the wait for the job-started hook, the CPU cap while someone uses the PC and
// the free disk to keep. One row each, with a row menu (no number keypad); each change saves at once with "Saved · Undo" (D770). The
// Docker disk compaction stays here too. Shared parts only; the words are in content.md.
import { Pane, RowMenu, Stack, Table, type Column } from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { budgetInUnits, budgetTotals } from '../../../budgetWords';
import { CAPS, HOOK_WAIT_MAX } from '../../../machines/MachineLimits';
import { MachineDockerDiskSection } from '../../../machines/MachineDockerDisk';
import type { MachineJobsModel } from '../../../runnermodel/api';
import { limitSystemsOf } from '../../../runnermodel/MachineJobsPane';
import { limitsFor, pctOf } from '../../../runnermodel/shareModel';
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

/** A few values from 1 to `max`, always with `now` and `max`. */
function spread(max: number, now: number): number[] {
  const out = new Set<number>([1, now, max]);
  const step = Math.max(1, Math.ceil(max / 8));
  for (let n = step; n < max; n += step) out.add(n);
  return [...out].sort((a, b) => a - b);
}

export function MachineAdvanced({
  m,
  model,
  onChanged,
}: {
  m: Machine;
  model: MachineJobsModel | undefined;
  onChanged: () => void;
}) {
  const session = useSession();
  const saver = useMachineSave(m, onChanged);
  const total = budgetTotals(m);
  const unit = budgetInUnits(m);
  const s = m.settings;
  const systems = model ? limitSystemsOf(model) : [];
  const byHand = s.budget_cpu_pct !== s.budget_memory_pct;
  const floorOff = m.policy?.disk_floor_off === true;
  const floor = s.disk_floor_gib || m.policy?.disk_floor_gib || 10;
  const cap = s.cpu_cap_pct ?? m.limits?.cpu_cap_in_use ?? 100;
  const capNo = m.os === 'macos' || m.policy?.cpu_cap_state === 'not_supported';
  const hook = s.gate_max_wait_minutes ?? HOOK_WAIT_MAX;
  const withNow = (list: number[], now: number) => (list.includes(now) ? list : [...list, now].sort((a, b) => a - b));
  const drain = s.drain_timeout_minutes ?? 30;
  const one = (what: string, body: Record<string, unknown>, undo: Record<string, unknown>) => saver.save(what, body, undo);
  const rows: Row[] = [
    {
      key: 'cpus',
      name: W.advCpus,
      now: W.advCpusNow(unit.cpus, total.cpus, byHand),
      items: [
        { value: 'auto', label: W.followShare, current: !byHand },
        ...spread(total.cpus, unit.cpus).map((n) => ({ value: String(n), label: `${n}`, current: byHand && n === unit.cpus })),
      ],
      pick: (v) => {
        // Automatic: the CPUs follow the share the memory keeps.
        const pct = v === 'auto' ? s.budget_memory_pct : pctOf(Number(v), total.cpus);
        const cpus = Math.max(1, Math.round((total.cpus * pct) / 100));
        const gb = unit.gb;
        one(`${W.advCpus}: ${v === 'auto' ? W.automatic : v}`, { budget_cpu_pct: pct, job_limits: limitsFor(cpus, gb, systems) }, { budget_cpu_pct: s.budget_cpu_pct, job_limits: model?.limits ?? {} });
      },
    },
    {
      key: 'memory',
      name: W.advMemory,
      now: W.advMemoryNow(unit.gb, total.gb, byHand),
      items: [
        { value: 'auto', label: W.followShare, current: !byHand },
        ...spread(total.gb, unit.gb).map((n) => ({ value: String(n), label: `${n} GB`, current: byHand && n === unit.gb })),
      ],
      pick: (v) => {
        const pct = v === 'auto' ? s.budget_cpu_pct : pctOf(Number(v), total.gb);
        const gb = Math.max(1, Math.round((total.gb * pct) / 100));
        one(`${W.advMemory}: ${v === 'auto' ? W.automatic : `${v} GB`}`, { budget_memory_pct: pct, job_limits: limitsFor(unit.cpus, gb, systems) }, { budget_memory_pct: s.budget_memory_pct, job_limits: model?.limits ?? {} });
      },
    },
    {
      key: 'drain',
      name: W.advDrain,
      now: W.min(drain),
      items: withNow(DRAIN, drain).map((n) => ({ value: String(n), label: W.min(n), current: n === drain })),
      pick: (v) => one(W.savedAdv(W.advDrain, W.min(Number(v))), { drain_timeout_minutes: Number(v) }, { drain_timeout_minutes: drain }),
    },
    {
      key: 'hook',
      name: W.advHook,
      now: W.min(hook),
      items: withNow(HOOK, hook).map((n) => ({ value: String(n), label: W.min(n), current: n === hook })),
      pick: (v) => one(W.savedAdv(W.advHook, W.min(Number(v))), { gate_max_wait_minutes: Number(v) }, { gate_max_wait_minutes: hook }),
    },
    {
      key: 'cap',
      name: W.advCap,
      now: capNo ? W.advCapNone : W.pct(cap),
      fixed: capNo,
      items: CAPS.map((n) => ({ value: String(n), label: W.pct(n), current: n === cap })),
      pick: (v) => one(W.savedAdv(W.advCap, W.pct(Number(v))), { cpu_cap_pct: Number(v) }, { cpu_cap_pct: cap }),
    },
    {
      key: 'floor',
      name: W.advFloor,
      now: floorOff ? W.advFloorOff : W.gb(floor),
      fixed: floorOff,
      items: withNow(FLOOR, floor).map((n) => ({ value: String(n), label: W.gb(n), current: n === floor })),
      pick: (v) => one(W.savedAdv(W.advFloor, W.gb(Number(v))), { disk_floor_gib: Number(v) }, { disk_floor_gib: floor }),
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
        <Table caption={W.advIntro} columns={columns} rows={rows} rowKey={(r) => r.key} rowLabel={(r) => r.name} />
        {saver.note}
        <MachineDockerDiskSection m={m} onChanged={onChanged} />
      </Stack>
    </Pane>
  );
}

