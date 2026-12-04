// LOOK137 (owner D214): the machine page keeps every fact the live console machine page shows, in a calmer order.
// 1 Problems first (only what needs a look, each with a link to Doctor). 2 Machine facts folded, as name: value rows.
// 3 Disks in one table, disks on the same drive in one row. 4 Jobs over time: one busy-slots strip, the jobs running
// now and next, and Show slots for the per-slot grid. Shared parts only; every word is in content.md ("Machine page
// words, LOOK137"). Prototype only: the data is demo data from store.ts.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  FactGrid,
  Meter,
  Pane,
  Segmented,
  Table,
  Timeline,
  type Column,
  type TimelineBarData,
  type TimelineRowData,
  type TimelineState,
} from '@crsp/ui';
import { END, JOBS, clock, dur, jobAt, type JobDef, type MachineDef } from './data';
import { jobPath, msAt } from './pool';
import { STATS_BEFORE, type DemoVolume, type MachineHealth } from './store';

const OS_NAME = { windows: 'Windows', macos: 'macOS', linux: 'Linux' } as const;
const DOCTOR = '/doctor';
const gb = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1)} TB` : `${Math.round(n * 10) / 10} GB`;
const ROLE: Record<DemoVolume['role'], string> = {
  system: 'system',
  data: 'crsp data',
  docker: 'Docker',
};

// ---------------------------------------------------------------------------------------------------------------
// 1. Problems first

export interface Problem {
  key: string;
  reason: string;
}

/** The disks of a machine merged by drive: "C:\ — system, crsp data, Docker". */
export interface DriveRow {
  drive: string;
  roles: string;
  sizeGb: number;
  freeGb: number;
  days: number | undefined;
  /** Docker in use on this drive, when Docker lives here. */
  dockerGb: number | undefined;
}

export function driveRows(h: MachineHealth): DriveRow[] {
  const by = new Map<string, DemoVolume[]>();
  for (const v of h.volumes) by.set(v.drive, [...(by.get(v.drive) ?? []), v]);
  const dockerGb = h.dockerUse
    ? h.dockerUse.images +
      h.dockerUse.cache +
      h.dockerUse.volumes +
      h.dockerUse.containers
    : undefined;
  return [...by.entries()].map(([drive, vols]) => {
    const first = vols[0] as DemoVolume;
    const days = vols.map((v) => v.days).filter((d): d is number => d !== undefined);
    return {
      drive,
      roles: vols.map((v) => ROLE[v.role]).join(', '),
      sizeGb: first.sizeGb,
      freeGb: first.freeGb,
      days: days.length ? Math.min(...days) : undefined,
      dockerGb: vols.some((v) => v.role === 'docker') ? dockerGb : undefined,
    };
  });
}

/** Only the facts that need a look: unexpected restart, swap high, a disk full in under 14 days, a clock out of sync,
 * a restart pending, GitHub or the controller out of reach. */
export function problemsOf(m: MachineDef, h: MachineHealth): Problem[] {
  const out: Problem[] = [];
  if (!h.reported)
    out.push({ key: 'unreported', reason: `${m.name} has not reported its health yet.` });
  if (h.reportAge)
    out.push({
      key: 'controller',
      reason: `The controller has heard nothing from ${m.name} since ${h.reportAge}, so every value below may be out of date.`,
    });
  if (h.unexpectedRestart)
    out.push({ key: 'restart', reason: `${m.name} restarted without being asked.` });
  if (h.swapTotalGb && (h.swapUsedGb ?? 0) / h.swapTotalGb >= 0.7)
    out.push({
      key: 'swap',
      reason: `Swap is ${Math.round(((h.swapUsedGb ?? 0) / h.swapTotalGb) * 100)}% used (${gb(h.swapUsedGb ?? 0)} of ${gb(h.swapTotalGb)}). Jobs slow down when memory spills to disk.`,
    });
  for (const d of driveRows(h)) {
    if (d.days !== undefined && d.days < 14)
      out.push({
        key: `disk-${d.drive}`,
        reason: `${d.drive} (${d.roles}) fills in about ${d.days} ${d.days === 1 ? 'day' : 'days'}: ${gb(d.freeGb)} free of ${gb(d.sizeGb)}.`,
      });
  }
  if (h.clockSkewS !== undefined && Math.abs(h.clockSkewS) > 30)
    out.push({
      key: 'clock',
      reason: `The clock is ${Math.round(Math.abs(h.clockSkewS))} s ${h.clockSkewS > 0 ? 'ahead of' : 'behind'} the controller.`,
    });
  if (h.restartPending)
    out.push({
      key: 'pending',
      reason: `A restart is pending (${h.restartReasons.join(', ') || 'no reason given'})${h.mayHitJobs ? ' and it may stop running jobs' : ''}.`,
    });
  if (h.github && !h.github.ok)
    out.push({ key: 'github', reason: `${m.name} cannot reach GitHub.` });
  return out;
}

export function ProblemsPane({ m, h }: { m: MachineDef; h: MachineHealth }) {
  const list = problemsOf(m, h);
  return (
    <Pane
      title="Needs a look"
      count={list.length}
      {...(list.length ? { tone: 'problem' as const } : {})}
    >
      {list.length === 0 ? (
        <p className="p-empty">Nothing on {m.name} needs a look.</p>
      ) : (
        <ul className="p-plain">
          {list.map((p) => (
            <li key={p.key} className="p-row">
              <span className="p-row__main">{p.reason}</span>
              <span className="p-row__act">
                <Link className="ds-link" to={DOCTOR}>
                  See it in Doctor
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Disks: one table

export function DisksPane({ h }: { h: MachineHealth }) {
  const rows = driveRows(h);
  const cols: Column<DriveRow>[] = [
    {
      id: 'disk',
      header: 'Disk',
      cell: (r) => (
        <>
          {r.drive} — {r.roles}
        </>
      ),
    },
    {
      id: 'free',
      header: 'Free',
      cell: (r) => (
        <Meter
          label={`${r.drive} used`}
          value={r.sizeGb - r.freeGb}
          max={r.sizeGb}
          warnAt={85}
          badAt={92}
          text={`${gb(r.freeGb)} free (${Math.round((r.freeGb / r.sizeGb) * 100)}%)`}
        />
      ),
    },
    { id: 'size', header: 'Size', cell: (r) => gb(r.sizeGb) },
    {
      id: 'days',
      header: 'Days until full',
      cell: (r) => (r.days === undefined ? 'free space is not falling' : String(r.days)),
    },
    {
      id: 'docker',
      header: 'Docker in use',
      cell: (r) => (r.dockerGb === undefined ? '-' : gb(r.dockerGb)),
    },
  ];
  return (
    <Pane title="Disks" count={rows.length}>
      <Table
        caption="Disks of this machine, one row per drive"
        columns={cols}
        rows={rows}
        rowKey={(r) => r.drive}
      />
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Machine facts, folded, name: value rows

const yn = (v: boolean | undefined) => (v === undefined ? undefined : v ? 'yes' : 'no');

export function MachineFactsPane({
  m,
  h,
  statusWord,
}: {
  m: MachineDef;
  h: MachineHealth;
  statusWord: string;
}) {
  const os = OS_NAME[m.os];
  const unknown: string[] = [];
  /** A value the system did not report: a dash and a footnote mark, never a row of its own words. */
  const val = (name: string, v: string | undefined): string => {
    if (v !== undefined) return v;
    unknown.push(name);
    return '*';
  };
  const swap =
    h.swapTotalGb === undefined || h.swapUsedGb === undefined
      ? undefined
      : h.swapTotalGb === 0
        ? 'none set up'
        : `${gb(h.swapUsedGb)} of ${gb(h.swapTotalGb)} used`;
  const d = h.dockerUse;
  const flag = (old: boolean | undefined) => (old ? ' (out of date)' : '');
  const items: { name: string; value: string }[] = [
    { name: 'Status', value: statusWord },
    { name: 'System', value: `${m.osLabel}, ${m.arch === 'arm64' ? 'arm64' : 'x64'}` },
    { name: 'Hardware', value: `${m.hardware}, ${m.memoryGb} GB memory` },
    { name: 'Runners live as', value: m.backendText },
    { name: 'Labels it offers', value: `self-hosted, ${m.labels.join(', ')}` },
    {
      name: 'Budget the pool may use',
      value: `memory ${m.memoryBudget}%, CPU ${m.cpuBudget}%`,
    },
    { name: 'Uptime', value: val('Uptime', h.uptime) },
    { name: 'Last boot', value: val('Last boot', h.lastBoot) },
    {
      name: 'Restarted without being asked',
      value: val('Restarted without being asked', yn(h.unexpectedRestart)),
    },
    { name: 'Restart pending', value: val('Restart pending', yn(h.restartPending)) },
    {
      name: 'Why it is pending',
      value: h.restartPending ? h.restartReasons.join(', ') : 'not pending',
    },
    { name: 'May restart now', value: val('May restart now', yn(h.mayRestartNow)) },
    {
      name: 'May stop running jobs',
      value: val('May stop running jobs', yn(h.mayHitJobs)),
    },
    {
      name: 'Updates waiting',
      value: val(
        'Updates waiting',
        h.updatesWaiting === undefined ? undefined : String(h.updatesWaiting),
      ),
    },
    { name: 'Update active hours', value: val('Update active hours', h.activeHours) },
    { name: 'Automatic updates', value: val('Automatic updates', h.autoUpdates) },
    {
      name: 'Power',
      value: val(
        'Power',
        h.onBattery === undefined
          ? undefined
          : h.onBattery
            ? 'on battery'
            : 'on mains power',
      ),
    },
    { name: 'Sleep', value: val('Sleep', h.sleep) },
    { name: 'Last wake', value: val('Last wake', h.lastWake) },
    {
      name: 'Round trip to the controller',
      value: val(
        'Round trip to the controller',
        h.rttMs === undefined ? undefined : `${h.rttMs} ms`,
      ),
    },
    { name: 'Last heartbeat', value: val('Last heartbeat', h.lastHeartbeat) },
    {
      name: 'Reconnects in 24 h',
      value: val(
        'Reconnects in 24 h',
        h.reconnects24h === undefined ? undefined : String(h.reconnects24h),
      ),
    },
    {
      name: 'GitHub',
      value: val(
        'GitHub',
        h.github === undefined
          ? undefined
          : h.github.ok
            ? `reachable, ${h.github.ms} ms`
            : `not reachable${h.github.error ? `: ${h.github.error}` : ''}`,
      ),
    },
    {
      name: 'DNS',
      value: val('DNS', h.dns === undefined ? undefined : h.dns.ok ? 'works' : 'fails'),
    },
    {
      name: 'Clock skew',
      value: val(
        'Clock skew',
        h.clockSkewS === undefined
          ? undefined
          : Math.abs(h.clockSkewS) < 1
            ? 'in sync with the controller'
            : `${Math.round(Math.abs(h.clockSkewS))} s ${h.clockSkewS > 0 ? 'ahead of' : 'behind'} the controller`,
      ),
    },
    { name: 'Swap', value: val('Swap', swap) },
    {
      name: 'Memory kills',
      value: val(
        'Memory kills',
        h.memoryKills === undefined
          ? undefined
          : `${h.memoryKills}${h.memoryKillRecent ? ', one recently' : ''}`,
      ),
    },
    {
      name: 'Last memory kill',
      value: val(
        'Last memory kill',
        h.lastMemoryKill ?? (h.memoryKills === 0 ? 'none' : undefined),
      ),
    },
    ...h.killScopes.map((k) => ({
      name: `Memory kills, ${k.scope.toLowerCase()} ${k.name}`,
      value: String(k.kills),
    })),
    {
      name: 'Agent',
      value: val('Agent', h.agent ? `${h.agent}${flag(h.agentOld)}` : undefined),
    },
    { name: 'Controller', value: val('Controller', h.controller) },
    {
      name: 'Runner app',
      value: val(
        'Runner app',
        h.runnerApp ? `${h.runnerApp}${flag(h.runnerAppOld)}` : undefined,
      ),
    },
    { name: 'Docker', value: val('Docker', h.docker) },
    {
      name: 'WSL',
      value: m.os === 'windows' ? val('WSL', h.wsl) : 'not used on this system',
    },
    {
      name: 'Docker disk',
      value: val(
        'Docker disk',
        d ? `${gb(d.images + d.cache + d.volumes + d.containers)} in use` : undefined,
      ),
    },
    { name: 'Docker, images', value: d ? gb(d.images) : '*' },
    { name: 'Docker, build cache', value: d ? gb(d.cache) : '*' },
    { name: 'Docker, volumes', value: d ? gb(d.volumes) : '*' },
    { name: 'Docker, containers', value: d ? gb(d.containers) : '*' },
    {
      name: 'Temperature',
      value: val('Temperature', h.tempC === undefined ? undefined : `${h.tempC} °C`),
    },
    {
      name: 'Slowed by heat',
      value: val(
        'Slowed by heat',
        h.throttled === undefined ? undefined : h.throttled ? 'yes' : 'no',
      ),
    },
    {
      name: 'Load, 1 min',
      value: val('Load, 1 min', h.load ? String(h.load[0]) : undefined),
    },
    {
      name: 'Load, 5 min',
      value: val('Load, 5 min', h.load ? String(h.load[1]) : undefined),
    },
    {
      name: 'Load, 15 min',
      value: val('Load, 15 min', h.load ? String(h.load[2]) : undefined),
    },
    {
      name: 'CPU taken by the host',
      value: val(
        'CPU taken by the host',
        h.stealPct === undefined ? undefined : `${h.stealPct}%`,
      ),
    },
  ];
  // The Docker detail rows are not unknown on a system without Docker use: they read * only when Docker use is missing.
  const hasUnknown = items.some((i) => i.value === '*');
  return (
    <Pane
      title="Machine facts"
      fold={{
        summary: `${items.length} facts: uptime ${h.uptime ?? '*'}, ${h.github?.ok === false ? 'GitHub out of reach' : 'connected'}, last heartbeat ${h.lastHeartbeat ?? '*'}`,
      }}
    >
      <FactGrid items={items} />
      {hasUnknown ? (
        <p className="p-fold-line">
          * Unknown on {os}: {os} does not report it to crsp.
        </p>
      ) : null}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Job stats and runners

type Window = '24h' | '7d';

export function StatsPane({ m, t }: { m: MachineDef; t: number }) {
  const [win, setWin] = useState<Window>('24h');
  const before = STATS_BEFORE[win];
  const jobs = JOBS.filter((d) => d.machine === m.id).map((d) => jobAt(d, t));
  const live = {
    ok: jobs.filter((j) => j.state === 'passed').length,
    failed: jobs.filter((j) => j.state === 'failed').length,
    cancelled: jobs.filter((j) => j.state === 'cancelled' && j.def.runner).length,
  };
  // The recording is a few minutes of a pool that ran for days: the earlier jobs of the window are demo numbers
  // spread over the machines by their slots.
  const share = m.slots / 24;
  const c = {
    succeeded: Math.round(before.ok * share) + live.ok,
    failed: Math.round(before.failed * share) + live.failed,
    cancelled: Math.round(before.cancelled * share) + live.cancelled,
    timed_out: Math.round(before.timedOut * share),
    over_memory: Math.round(before.overMemory * share),
    stopped: Math.round(before.stopped * share),
  };
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  const words: [keyof typeof c, string][] = [
    ['succeeded', 'Succeeded'],
    ['failed', 'Failed'],
    ['cancelled', 'Cancelled'],
    ['timed_out', 'Timed out'],
    ['over_memory', 'Over memory'],
    ['stopped', 'Stopped by crsp'],
  ];
  const failedNow = jobs.filter((j) => j.state === 'failed');
  const last = failedNow.sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0];
  const top = new Map<string, number>();
  for (const j of failedNow) top.set(j.def.name, (top.get(j.def.name) ?? 0) + 1);
  const runnerRows = m.runners.map((r) => {
    const mine = jobs.filter((j) => j.def.runner === r.name);
    const done = mine.filter((j) => j.state === 'passed' || j.state === 'failed');
    const ok = done.filter((j) => j.state === 'passed').length;
    const avg = done.length
      ? done.reduce((a, j) => a + j.elapsed, 0) / done.length
      : undefined;
    const busySecs = mine.reduce(
      (a, j) =>
        a +
        Math.max(
          0,
          Math.min(t, j.def.startAt + (j.state === 'running' ? j.elapsed : j.elapsed)) -
            j.def.startAt,
        ),
      0,
    );
    return {
      name: r.name,
      jobs: mine.length,
      ok,
      bad: done.length - ok,
      avg,
      busy:
        mine.length === 0
          ? undefined
          : Math.min(100, Math.round((busySecs / Math.max(t, 1)) * 100)),
    };
  });
  const cols: Column<(typeof runnerRows)[number]>[] = [
    { id: 'runner', header: 'Runner', cell: (r) => r.name.replace(/-r\d+$/, '') },
    { id: 'jobs', header: 'Jobs', cell: (r) => String(r.jobs) },
    { id: 'ok', header: 'Succeeded', cell: (r) => String(r.ok) },
    { id: 'bad', header: 'Failed or cut short', cell: (r) => String(r.bad) },
    {
      id: 'avg',
      header: 'Average run time',
      cell: (r) => (r.avg === undefined ? 'no jobs yet' : dur(r.avg)),
    },
    {
      id: 'busy',
      header: 'Busy',
      cell: (r) => (r.busy === undefined ? 'no jobs yet' : `${r.busy}%`),
    },
  ];
  const avgAll = jobs.filter((j) => j.state === 'passed' || j.state === 'failed');
  return (
    <Pane
      title="Job stats"
      fold={{
        open: true,
        summary: `${total} jobs in ${win === '24h' ? 'the last 24 hours' : 'the last 7 days'}, ${c.failed} failed, busy ${before.busy}%`,
      }}
    >
      <Segmented<Window>
        label="Job stats window"
        allLabel={null}
        value={win}
        onChange={(v) => v && setWin(v)}
        options={[
          { value: '24h', label: '24 h' },
          { value: '7d', label: '7 days' },
        ]}
      />
      <p className="p-fold-line">
        Jobs that finished in {win === '24h' ? 'the last 24 hours' : 'the last 7 days'}.
      </p>
      <div className="p-meters">
        {words.map(([key, label]) => (
          <Meter
            key={key}
            label={label}
            value={c[key]}
            max={Math.max(1, total)}
            text={`${c[key]} of ${total} jobs`}
            warnAt={101}
            badAt={101}
          />
        ))}
      </div>
      <FactGrid
        items={[
          {
            name: 'Average run time',
            value: avgAll.length
              ? dur(avgAll.reduce((a, j) => a + j.elapsed, 0) / avgAll.length)
              : 'no jobs yet',
          },
          {
            name: 'Average queue wait',
            value: dur(
              jobs.length
                ? Math.round(jobs.reduce((a, j) => a + j.waited, 0) / jobs.length)
                : 0,
            ),
          },
          { name: 'Busy', value: `${before.busy}%` },
          {
            name: 'Last failure',
            value: last ? (
              <>
                <Link className="ds-link" to={jobPath(last.def.id)}>
                  {last.def.name}
                </Link>{' '}
                in {last.run.repo}, failed at {clock(last.endedAt ?? 0)}
              </>
            ) : (
              `none in ${win === '24h' ? 'the last 24 hours' : 'the last 7 days'}`
            ),
          },
          ...[...top.entries()].map(([name, n]) => ({
            name: `Top failing: ${name}`,
            value: `${n} ${n === 1 ? 'failure' : 'failures'}`,
          })),
        ]}
      />
      {runnerRows.length === 0 ? (
        <p className="p-empty">No runner is on this machine.</p>
      ) : (
        <Table
          caption="Runners of this machine"
          columns={cols}
          rows={runnerRows}
          rowKey={(r) => r.name}
        />
      )}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// 5. Jobs over time: the busy-slots strip, running now and next, Show slots

interface Span {
  def: JobDef;
  start: number;
  end: number;
}

function spansOf(m: MachineDef): Span[] {
  const out: Span[] = [];
  for (const d of JOBS) {
    if (d.machine !== m.id || d.skipped || !d.runner) continue;
    const v = jobAt(d, END);
    if (v.state === 'skipped') continue;
    if (v.state === 'cancelled' && v.endedAt !== undefined && v.endedAt <= d.startAt)
      continue;
    const secs = d.steps.reduce((a, s) => a + s.secs, 0);
    out.push({ def: d, start: d.startAt, end: v.endedAt ?? d.startAt + secs });
  }
  return out;
}

const EMPTY = 'No job ran, runs or waits on this machine in this recording.';

export function JobsOverTimePane({ m, t }: { m: MachineDef; t: number }) {
  const [slots, setSlots] = useState(false);
  const spans = spansOf(m);
  const nowMs = msAt(t);
  const fromMs = msAt(0) - 5 * 60_000;
  const toMs = msAt(END) + 5 * 60_000;

  // The strip: how many slots are busy, over time. Cut where a job starts or ends and at now.
  const cuts = [...new Set([...spans.flatMap((s) => [s.start, s.end]), t])].sort(
    (a, b) => a - b,
  );
  const stripBars: TimelineBarData[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i] as number;
    const b = cuts[i + 1] as number;
    const n = spans.filter((s) => s.start <= a && s.end >= b).length;
    if (n === 0) continue;
    const state: TimelineState = b <= t ? 'done' : a >= t ? 'forecast' : 'running';
    stripBars.push({
      id: `busy-${a}`,
      rowKey: `${m.id}:busy`,
      state,
      label: `${n} busy`,
      startMs: msAt(a),
      endMs: msAt(b),
      detail: `${n} of ${m.slots} slots busy, ${clock(a)} to ${clock(b)}${state === 'forecast' ? ' (forecast)' : ''}`,
    });
  }
  const stripRows: TimelineRowData[] = [
    { key: `${m.id}:busy`, label: 'busy slots', group: m.name },
  ];

  // The grid: only slots that had or will have jobs.
  const used = [...new Set(spans.map((s) => s.def.slot))].sort((a, b) => a - b);
  const slotRows: TimelineRowData[] = used.map((n) => ({
    key: `${m.id}:${n}`,
    label: `slot ${n}`,
    group: m.name,
  }));
  const slotBars: TimelineBarData[] = spans.map((s) => {
    const v = jobAt(s.def, t);
    const state: TimelineState =
      s.end <= t
        ? v.state === 'failed'
          ? 'failed'
          : 'done'
        : s.start <= t
          ? 'running'
          : s.def.queuedAt <= t
            ? 'waiting_runner'
            : 'forecast';
    return {
      id: `job-${s.def.id}`,
      rowKey: `${m.id}:${s.def.slot}`,
      state,
      label: s.def.name,
      startMs: msAt(s.start),
      endMs: msAt(s.end),
      ...(s.def.queuedAt < s.start && s.def.queuedAt <= t
        ? { waitFromMs: msAt(s.def.queuedAt) }
        : {}),
      detail: `${s.def.name}, ${clock(s.start)} to ${clock(s.end)}`,
    };
  });

  const next = spans
    .filter((s) => s.start > t)
    .sort((a, b) => a.start - b.start)
    .slice(0, 3);
  const now = spans.filter((s) => s.start <= t && s.end > t);

  return (
    <Pane
      title="Jobs over time"
      actions={
        <Button onPress={() => setSlots((x) => !x)}>
          {slots ? 'Hide slots' : 'Show slots'}
        </Button>
      }
    >
      <p className="p-fold-line">
        Past to the left, forecast to the right. Slots busy at the same time are one
        strip; Show slots draws each slot that had or will have a job.
      </p>
      {slots ? (
        <Timeline
          label={`Slots of ${m.name}`}
          rows={slotRows}
          bars={slotBars}
          nowMs={nowMs}
          fromMs={fromMs}
          toMs={toMs}
          moreBefore={false}
          emptyText={EMPTY}
        />
      ) : (
        <Timeline
          label={`Busy slots of ${m.name}`}
          rows={stripRows}
          bars={stripBars}
          nowMs={nowMs}
          fromMs={fromMs}
          toMs={toMs}
          moreBefore={false}
          emptyText={EMPTY}
        />
      )}
      <ul className="p-plain">
        <li>
          <b>Running now:</b>{' '}
          {now.length
            ? now.map((s) => `${s.def.name} (slot ${s.def.slot})`).join(', ')
            : 'nothing'}
        </li>
        <li>
          <b>Next:</b>{' '}
          {next.length
            ? next
                .map((s) => `${s.def.name}, about ${clock(s.start)} (slot ${s.def.slot})`)
                .join('; ')
            : 'nothing planned'}
        </li>
      </ul>
    </Pane>
  );
}
