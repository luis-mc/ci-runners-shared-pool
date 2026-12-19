// LOOK430 (owner D768, D771, LOOK459), LOOK463 (owner D824): Advanced. The few settings crsp works out itself, kept for the machine where
// crsp is wrong: the time to finish running jobs, the wait for the job-started hook, the CPU cap while someone
// uses the PC and the free disk to keep. One row each, with a row menu (no number keypad); each change saves at once with
// "Saved · Undo" (D770). The rows show open on Settings: a Settings page never folds. The Docker disk compaction stays here.
import { Message, Pane, RowMenu, Stack, Table, type Column } from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { CAPS, HOOK_WAIT_MAX } from '../../../machines/MachineLimits';
import { MachineDockerDiskSection } from '../../../machines/MachineDockerDisk';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { MACHINE_TABS_WORDS as T } from './machineTabWords';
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

const withNow = (list: number[], now: number) =>
  list.includes(now) ? list : [...list, now].sort((a, b) => a - b);

export function MachineAdvanced({ m, onChanged }: { m: Machine; onChanged: () => void }) {
  const session = useSession();
  const saver = useMachineSave(m, onChanged);
  const s = m.settings;
  const floorOff = m.policy?.disk_floor_off === true;
  const floor = s.disk_floor_gib || m.policy?.disk_floor_gib || 10;
  const cap = s.cpu_cap_pct ?? m.limits?.cpu_cap_in_use ?? 100;
  const capNo = m.os === 'macos' || m.policy?.cpu_cap_state === 'not_supported';
  const capApplying = m.policy?.cpu_cap_state === 'applying';
  const capFailed = m.policy?.cpu_cap_state === 'failed';
  const hook = s.gate_max_wait_minutes ?? HOOK_WAIT_MAX;
  const drain = s.drain_timeout_minutes ?? 30;
  const rows: Row[] = [];
  rows.push(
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
        saver.save(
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
        saver.save(
          W.savedAdv(W.advHook, W.min(Number(v))),
          { gate_max_wait_minutes: Number(v) },
          { gate_max_wait_minutes: hook },
        ),
    },
    {
      key: 'cap',
      name: W.advCap,
      now: capNo ? W.advCapNone : capApplying ? T.capApplying : W.pct(cap),
      fixed: capNo,
      items: CAPS.map((n) => ({ value: String(n), label: W.pct(n), current: n === cap })),
      pick: (v) =>
        saver.save(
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
        saver.save(
          W.savedAdv(W.advFloor, W.gb(Number(v))),
          { disk_floor_gib: Number(v) },
          { disk_floor_gib: floor },
        ),
    },
  );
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
  // The Docker disk fields save at once too: each change is sent when it is made.
  // While the agent has not reported the cap, the page reads again by itself every 2 s.
  useEffect(() => {
    if (!capApplying) return;
    const timer = setInterval(onChanged, 2000);
    return () => clearInterval(timer);
  }, [capApplying, onChanged]);
  const [mode, setMode] = useState<Schemas['DockerCompactMode']>(
    s.docker_compact ?? 'auto',
  );
  const [threshold, setThreshold] = useState(s.docker_compact_threshold_gib ?? 30);
  const [idle, setIdle] = useState(s.docker_compact_idle_minutes ?? 30);
  // A number typed in a field is saved when the person stops typing, not on every key.
  // One timer for each field, so a second field never cancels the first one's save.
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  const later = (key: string, fn: () => void) => {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(fn, 800);
  };
  return (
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
        {capFailed ? (
          <Message tone="problem">{T.capFailed(m.policy?.cpu_cap_detail)}</Message>
        ) : null}
        <MachineDockerDiskSection
          m={m}
          onChanged={onChanged}
          fields={{
            mode,
            onMode: (v) => {
              setMode(v);
              saver.save(
                W.savedAdv(T.advDocker, v),
                { docker_compact: v },
                { docker_compact: s.docker_compact ?? 'auto' },
              );
            },
            threshold,
            onThreshold: (n) => {
              setThreshold(n);
              later('at', () =>
                saver.save(
                  W.savedAdv(T.advDockerAt, W.gb(n)),
                  { docker_compact_threshold_gib: n },
                  { docker_compact_threshold_gib: s.docker_compact_threshold_gib ?? 30 },
                ),
              );
            },
            idle,
            onIdle: (n) => {
              setIdle(n);
              later('idle', () =>
                saver.save(
                  W.savedAdv(T.advDockerIdle, W.min(n)),
                  { docker_compact_idle_minutes: n },
                  { docker_compact_idle_minutes: s.docker_compact_idle_minutes ?? 30 },
                ),
              );
            },
          }}
        />
      </Stack>
    </Pane>
  );
}
