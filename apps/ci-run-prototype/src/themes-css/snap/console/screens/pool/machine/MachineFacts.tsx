// LOOK177: "Machine facts", folded: one grid of everything the machine reports. A fact it does not report shows `*`,
// and one footnote says why (Windows does not report some of them). Q-M2: one row, Uptime (7 days), links to Setup,
// where the history is.
import { BUDGET_WORDS, budgetText, budgetTotals } from '../../budgetWords';
import { machinePath } from '../../crsp/common/paths';
import {
  FACT_UNKNOWN,
  FactGrid,
  Pane,
  Stack,
  Text,
  TextLink,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatSize,
  formatTime,
} from '@snap/ui';
import type { ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { OS_NAME, dockerBytes, skewWords, uptimeWords } from '../machineHealth';
import { or } from './machineView';
import { MODEL_WORDS } from '../../runnermodel/words';
import { useDiskUse } from '../../crsp/setup/machines/MachineDiskBlock';
import { VM_WORDS } from '../../crsp/setup/machines/words944';

type Machine = Schemas['Machine'];
type Health = Schemas['MachineHealth'];

const yesNo = (v: boolean | undefined): string | undefined =>
  v === undefined ? undefined : v ? 'yes' : 'no';

export function factsOf(
  m: Machine,
  h: Health | undefined,
  uptime7: ReactNode,
): { name: string; value: ReactNode }[] {
  const b = h?.boot;
  const u = h?.updates;
  const p = h?.power;
  const c = h?.connectivity;
  const v = h?.versions;
  const t = h?.thermal;
  const sw = h?.swap;
  const oom = h?.oom;
  const d = h?.docker_use;
  const docker = dockerBytes(h);
  const flag = (out: boolean | undefined) => (out ? ' (out of date)' : '');
  const hours =
    u?.active_hours_start !== undefined && u.active_hours_end !== undefined
      ? `${String(u.active_hours_start).padStart(2, '0')}:00 to ${String(u.active_hours_end).padStart(2, '0')}:00`
      : undefined;
  const state = m.online
    ? m.state === 'active'
      ? 'online'
      : m.state
    : `offline${m.state_reason ? `: ${m.state_reason}` : ''}`;
  const bytes = (n: number | undefined) => (n === undefined ? undefined : formatSize(n));
  return [
    { name: 'Status', value: state },
    { name: 'System', value: or(m.os_label ?? OS_NAME[m.os]) },
    { name: 'Hardware', value: or(m.hardware) },
    {
      name: 'Runners live as',
      value: or(
        m.backends
          .filter((b) => b.usable)
          .map((b) => b.name)
          .join(', '),
      ),
    },
    {
      name: BUDGET_WORDS.name,
      value: budgetText(m),
    },
    {
      name: 'Uptime',
      value: or(
        b?.uptime_seconds === undefined ? undefined : uptimeWords(b.uptime_seconds),
      ),
    },
    { name: 'Uptime (7 days)', value: uptime7 },
    {
      name: 'Last boot',
      value: or(
        b?.last_boot_at === undefined ? undefined : formatDateTime(b.last_boot_at),
      ),
    },
    { name: 'Restarted without being asked', value: or(yesNo(b?.unexpected_restart)) },
    { name: 'Restart pending', value: or(yesNo(u?.restart_pending)) },
    {
      name: 'Why it is pending',
      value: or(
        u?.restart_reasons && u.restart_reasons.length > 0
          ? u.restart_reasons.join(', ')
          : u?.restart_pending === false
            ? 'not pending'
            : undefined,
      ),
    },
    { name: 'May restart now', value: or(yesNo(u?.restart_may_happen_now)) },
    { name: 'May stop running jobs', value: or(yesNo(u?.restart_may_hit_jobs)) },
    {
      name: 'Updates waiting',
      value: or(
        u?.pending_update_count === undefined
          ? undefined
          : String(u.pending_update_count),
      ),
    },
    { name: 'Update active hours', value: or(hours) },
    { name: 'Automatic updates', value: or(u?.auto_update_state || undefined) },
    {
      name: 'Power',
      value: or(
        p?.on_battery === undefined
          ? undefined
          : p.on_battery
            ? 'on battery'
            : 'on mains power',
      ),
    },
    {
      name: 'Sleep',
      value: or(
        p?.sleep_enabled === undefined
          ? undefined
          : p.sleep_enabled
            ? `can go to sleep${p.sleep_modes?.length ? ` (${p.sleep_modes.join(', ')})` : ''}`
            : 'never goes to sleep',
      ),
    },
    {
      name: 'Last wake',
      value: or(
        p?.last_wake_at === undefined ? undefined : formatDateTime(p.last_wake_at),
      ),
    },
    {
      name: 'Round trip to the controller',
      value: or(c?.rtt_ms === undefined ? undefined : `${c.rtt_ms} ms`),
    },
    {
      name: 'Last heartbeat',
      value: or(
        c?.last_heartbeat_at === undefined ? undefined : formatTime(c.last_heartbeat_at),
      ),
    },
    {
      name: 'Reconnects in 24 h',
      value: or(c?.reconnects_24h === undefined ? undefined : String(c.reconnects_24h)),
    },
    {
      name: 'GitHub',
      value: or(
        c?.github?.reachable === undefined
          ? undefined
          : c.github.reachable
            ? `reachable${c.github.latency_ms !== undefined ? `, ${c.github.latency_ms} ms` : ''}`
            : `not reachable${c.github.error ? `: ${c.github.error}` : ''}`,
      ),
    },
    {
      name: 'DNS',
      value: or(
        c?.dns?.ok === undefined
          ? undefined
          : c.dns.ok
            ? 'works'
            : `fails${c.dns.error ? `: ${c.dns.error}` : ''}`,
      ),
    },
    {
      name: 'Clock skew',
      value: or(
        c?.clock_skew_seconds === undefined ? undefined : skewWords(c.clock_skew_seconds),
      ),
    },
    {
      name: 'Swap',
      value: or(
        sw?.total_bytes === undefined || sw.used_bytes === undefined
          ? undefined
          : sw.total_bytes === 0
            ? 'none set up'
            : `${formatSize(sw.used_bytes)} of ${formatSize(sw.total_bytes)} used`,
      ),
    },
    {
      name: 'Memory kills',
      value: or(
        oom?.total_kills === undefined
          ? undefined
          : `${oom.total_kills}${oom.recent ? ', one recently' : ''}`,
      ),
    },
    {
      name: 'Last memory kill',
      value: or(
        oom?.last_kill_at !== undefined
          ? formatDateTime(oom.last_kill_at)
          : oom?.total_kills === 0
            ? 'none'
            : undefined,
      ),
    },
    {
      name: 'Agent',
      value: or(v?.agent ? `${v.agent}${flag(v.agent_out_of_date)}` : undefined),
    },
    { name: 'Controller', value: or(v?.controller || undefined) },
    {
      name: 'Runner app',
      value: or(
        v?.runner_app ? `${v.runner_app}${flag(v.runner_out_of_date)}` : undefined,
      ),
    },
    {
      name: 'Docker',
      value: or(
        v?.docker ? `${v.docker_kind ? `${v.docker_kind} ` : ''}${v.docker}` : undefined,
      ),
    },
    { name: 'WSL', value: or(v?.wsl || undefined) },
    {
      name: 'Docker disk',
      value: or(docker === undefined ? undefined : `${formatSize(docker)} in use`),
    },
    { name: 'Docker images', value: or(bytes(d?.images_bytes)) },
    { name: 'Docker build cache', value: or(bytes(d?.build_cache_bytes)) },
    { name: 'Docker volumes', value: or(bytes(d?.volumes_bytes)) },
    { name: 'Docker containers', value: or(bytes(d?.containers_bytes)) },
    {
      name: 'Temperature',
      value: or(
        t?.max_temp_celsius === undefined
          ? undefined
          : `${formatNumber(t.max_temp_celsius, 1)} °C`,
      ),
    },
    {
      name: 'Slowed by heat',
      value: or(
        t?.throttled === undefined
          ? undefined
          : t.throttled
            ? `yes${t.throttle_detail ? `: ${t.throttle_detail}` : ''}`
            : 'no',
      ),
    },
  ];
}

/** "42 facts: uptime 9 days 4 h, connected, last heartbeat 07:53:28". */
export function factsSummary(m: Machine, h: Health | undefined, count: number): string {
  const up = h?.boot?.uptime_seconds;
  const beat = h?.connectivity?.last_heartbeat_at;
  return [
    `${count} facts`,
    up === undefined ? undefined : `uptime ${uptimeWords(up)}`,
    m.online ? 'connected' : 'offline',
    beat === undefined ? undefined : `last heartbeat ${formatTime(beat)}`,
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/^(\d+ facts), /, '$1: ');
}

export function MachineFacts({ m, health }: { m: Machine; health: Health | undefined }) {
  const client = useClient();
  const up = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/machines/{machineId}/uptime', {
          params: { path: { machineId: m.id } },
        }),
      ),
    [client, m.id],
  );
  const week =
    up.result.state === 'ready'
      ? up.result.data.windows.find((w) => w.window === '7d')
      : undefined;
  const uptime7: ReactNode =
    week?.uptime_pct === undefined ? (
      FACT_UNKNOWN
    ) : (
      <>
        {formatPercent(week.uptime_pct)},{' '}
        <TextLink to={machinePath(m.id)}>history in Setup</TextLink>
      </>
    );
  const items = factsOf(m, health, uptime7);
  const os = OS_NAME[m.os] ?? m.os;
  return (
    <Pane title="Machine facts" fold={{ summary: factsSummary(m, health, items.length) }}>
      <FactGrid items={items} unknownOn={os} />
    </Pane>
  );
}

/**
 * The names of the short list of the Setup machine page (LOOK334): what the machine is, not what it does now. LOOK372:
 * no "Runners live as" (the Jobs on this machine pane says how each system runs), and CPUs and Memory in the same units
 * as the CI budget (D646). LOOK413 (D771): no Docker or WSL line either: the Found on this machine pane says them, read only.
 */
const SHORT_FACTS = [
  'Status',
  'System',
  'Hardware',
  'CPUs',
  'Memory',
  'Agent',
  'Controller',
  'Runner app',
  'Power',
  'Sleep',
  VM_WORDS.name,
  VM_WORDS.lastBoot,
] as const;

/** The short facts: only what is known (no `*`, no footnote), in a pane that never folds. */
/** LOOK395: the short facts in three groups (Hardware, Software, Power); `Status` is the Now cluster's. */
const FACT_GROUPS = [
  {
    title: MODEL_WORDS.factsHardware,
    names: ['System', 'Hardware', 'CPUs', 'Memory', VM_WORDS.name],
  },
  { title: MODEL_WORDS.factsSoftware, names: ['Agent', 'Controller', 'Runner app'] },
  { title: MODEL_WORDS.factsPower, names: ['Power', 'Sleep', VM_WORDS.lastBoot] },
] as const;

export function MachineFactsShort({
  m,
  health,
}: {
  m: Machine;
  health: Health | undefined;
}) {
  const items = factsOf(m, health, null)
    .filter((f) => (SHORT_FACTS as readonly string[]).includes(f.name))
    .filter((f) => f.value !== FACT_UNKNOWN);
  const vm = useDiskUse(m.id)?.vm;
  if (vm)
    items.push({
      name: VM_WORDS.name,
      value: vm.vm ? VM_WORDS.yes(vm.host) : vm.wsl ? VM_WORDS.wsl : VM_WORDS.no,
    });
  const total = budgetTotals(m);
  if (total.gb > 0) {
    const at = items.findIndex((f) => f.name === 'Hardware');
    items.splice(at < 0 ? 2 : at + 1, 0, { name: 'Memory', value: `${total.gb} GB` });
  }
  if (total.cpus > 0) items.push({ name: 'CPUs', value: String(total.cpus) });
  const order = SHORT_FACTS as readonly string[];
  items.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  return (
    <Pane title={MODEL_WORDS.factsMachineTitle}>
      <Stack>
        {FACT_GROUPS.map((g) => {
          // LOOK454: the group title says Hardware and Power, so the row says what it is; the cores are the CPUs row.
          const own = items
            .filter((f) => (g.names as readonly string[]).includes(f.name))
            .sort(
              (a, b) =>
                (g.names as readonly string[]).indexOf(a.name) -
                (g.names as readonly string[]).indexOf(b.name),
            )
            .map((f) =>
              f.name === 'Hardware'
                ? {
                    ...f,
                    name: 'Processor',
                    value:
                      typeof f.value === 'string'
                        ? f.value.replace(/,\s*\d+\s+cores?$/, '')
                        : f.value,
                  }
                : f.name === 'Power'
                  ? { ...f, name: 'Source' }
                  : f,
            );
          return own.length === 0 ? null : (
            <Stack key={g.title} gap="tight">
              <Text>
                <b>{g.title}</b>
              </Text>
              <FactGrid items={own} dense />
            </Stack>
          );
        })}
      </Stack>
    </Pane>
  );
}

/** LOOK395: the machine's state as one fact, for the Now cluster. */
export function machineStateOf(m: Machine): string {
  return m.online
    ? m.state === 'active'
      ? 'online'
      : m.state
    : `offline${m.state_reason ? `: ${m.state_reason}` : ''}`;
}
