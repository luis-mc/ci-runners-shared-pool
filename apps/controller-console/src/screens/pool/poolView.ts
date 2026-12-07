// CRSP511: what a layout that draws its own Overview reads, from the console's own data: plain values, no markup.
// Pure functions over the controller's answers (tested in overviewView.test.ts); `useOverviewView` loads the rest.
import type {
  OverviewAlert,
  OverviewCardData,
  OverviewChip,
  OverviewLane,
  OverviewNextRow,
  OverviewStep,
  OverviewTimeline,
  OverviewTone,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { jobNames, labelsInUse, sizeWords, startWord } from './poolPanes';
import { startsAbout, needsYou } from './poolWords';
import { machineStatus } from './poolShared';
import { JOBS_HISTORY, jobPath, repositoryPath } from '../crsp/common/paths';

type Machine = Schemas['Machine'];
type Job = Schemas['Job'];

const GIB = 1024 ** 3;
const gib = (n: number): string => String(Math.round(n * 10) / 10);

/** The step of a waiting job: no runner has its labels, or its machine takes no jobs: still finding a runner. */
export function stepOfWaiting(j: Pick<Job, 'wait_reason'>): OverviewStep {
  return j.wait_reason === 'no_runner_with_labels' || j.wait_reason === 'machine_drained'
    ? 'finding'
    : 'room';
}

/** The tone of a chip: a job that no runner fits is a problem, one that waits is waiting, one that runs is info. */
const chipTone = (j: Job, step: OverviewStep): OverviewTone =>
  j.wait_reason === 'no_runner_with_labels'
    ? 'problem'
    : step === 'running' || step === 'starting'
      ? 'info'
      : 'warn';

/** Every repository with its jobs that wait or run in their steps, and how many finished (the board, per repository). */
export function boardLanes(
  repositories: readonly string[],
  live: readonly Job[],
  finishedBy: ReadonlyMap<string, number>,
): OverviewLane[] {
  const names = [...repositories];
  for (const j of live) if (!names.includes(j.repository)) names.push(j.repository);
  return names.map((name) => {
    const mine = live.filter((j) => j.repository === name);
    const chips: OverviewChip[] = mine.map((j) => {
      const step: OverviewStep =
        j.state === 'running'
          ? j.started_at
            ? 'running'
            : 'starting'
          : stepOfWaiting(j);
      return {
        id: j.id,
        name: j.job_name,
        step,
        tone: chipTone(j, step),
        title: j.job_name,
        to: jobPath(j.id),
      };
    });
    return {
      name,
      chips,
      finished: finishedBy.get(name) ?? 0,
      to: mine[0] ? jobPath(mine[0].id) : JOBS_HISTORY,
    };
  });
}

/** The board's one status line: running (with starting), waiting and finished. */
export function boardCounts(lanes: readonly OverviewLane[]): {
  running: number;
  waiting: number;
  finished: number;
} {
  const c = { running: 0, waiting: 0, finished: 0 };
  for (const l of lanes) {
    c.finished += l.finished;
    for (const ch of l.chips)
      if (ch.step === 'running' || ch.step === 'starting') c.running += 1;
      else c.waiting += 1;
  }
  return c;
}

const meter = (used: number | undefined, of: number | undefined, unit: string) =>
  used === undefined || of === undefined
    ? undefined
    : { text: `${gib(used)} of ${gib(of)}${unit}`, of };

/** A machine card: pool size in the title, CPU and Memory in cores and GiB (percent while the facts are not known). */
export function machineCard(m: Machine, running: readonly Job[]): OverviewCardData {
  const s = machineStatus(m);
  const cpus = m.facts?.threads ?? m.facts?.cores;
  const mem = m.facts?.memory_bytes;
  const cpu = m.load?.cpu_pct;
  const memPct = m.load?.memory_pct;
  const totalGib = mem ? mem / GIB : undefined;
  const cpuText =
    cpu === undefined
      ? 'not known'
      : cpus
        ? (meter((cpu / 100) * cpus, cpus, '')?.text ?? '')
        : `${Math.round(cpu)}%`;
  const memText =
    memPct === undefined
      ? 'not known'
      : totalGib
        ? (meter((memPct / 100) * totalGib, totalGib, ' GiB')?.text ?? '')
        : `${Math.round(memPct)}%`;
  const over =
    (cpu !== undefined &&
      m.settings.budget_cpu_pct !== undefined &&
      cpu > m.settings.budget_cpu_pct) ||
    (memPct !== undefined &&
      m.settings.budget_memory_pct !== undefined &&
      memPct > m.settings.budget_memory_pct);
  const tone: OverviewTone =
    over || s.kind === 'failed'
      ? 'problem'
      : s.kind === 'ok'
        ? m.slots_used * 2 >= Math.max(1, m.settings.job_slots)
          ? 'info'
          : 'ok'
        : s.kind === 'off' || s.kind === 'waiting'
          ? 'warn'
          : 'ok';
  const size = sizeWords(m);
  return {
    id: m.id,
    title: size ? `${m.name} ${size}` : m.name,
    tone,
    status: s.kind === 'ok' ? undefined : s.word,
    cpu: { text: cpuText, percent: cpu === undefined ? null : cpu },
    memory: { text: memText, percent: memPct === undefined ? null : memPct },
    over,
    running: jobNames(m, running).join(', '),
    to: `/pool/machines/${m.id}`,
  };
}

const NEXT_SHOWN = 3;

/** The first jobs of the queue in the order crsp starts them, with the clock time of each. */
export function nextRows(queued: readonly Job[], readAt: number): OverviewNextRow[] {
  return [...queued]
    .sort((a, b) => (a.queue_position ?? 1e9) - (b.queue_position ?? 1e9))
    .slice(0, NEXT_SHOWN)
    .map((j) => {
      const w = startWord(j);
      return {
        id: j.id,
        job: j.job_name,
        status: w.word,
        tone: w.kind === 'failed' ? 'problem' : 'warn',
        when: startsAbout(j.queue_eta, readAt).toLowerCase(),
      };
    });
}

const two = (n: number) => String(n).padStart(2, '0');
/** "2026-11-28 22:14" in the browser's time zone. */
export function dateTimeWords(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** What needs the owner: a machine that is offline, a repository whose jobs wait for a label no runner has. */
export function needsYouList(
  machines: readonly Machine[],
  queued: readonly Job[],
): OverviewAlert[] {
  const out: OverviewAlert[] = [];
  for (const m of machines)
    if (!m.online)
      out.push({
        id: `machine-${m.id}`,
        severity: 'needs-you',
        text: `${m.name} is offline${m.last_seen_at ? ` since ${dateTimeWords(Date.parse(m.last_seen_at))}` : ''}. Open it to bring it back.`,
        action: 'Open',
        to: `/pool/machines/${m.id}`,
      });
  const seen = new Set<string>();
  for (const j of queued) {
    if (!needsYou(j) || j.wait_reason !== 'no_runner_with_labels') continue;
    const labels = (j.wait_text ?? '').trim();
    const key = `${j.repository}|${labels}`;
    if (labels === '' || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `labels-${key}`,
      severity: 'needs-you',
      text: `${j.repository} waits for a runner with the ${labels.includes(',') ? 'labels' : 'label'} ${labels}. Open the repository to fix its runs-on variable.`,
      action: 'Open',
      to: repositoryPath(j.repository),
    });
  }
  return out;
}

/** The findings of Doctor that are not ok, as a line each: what is wrong, the detail and the one fix. */
export function doctorList(items: readonly Schemas['DoctorFinding'][]): OverviewAlert[] {
  return items
    .filter(
      (f) => f.severity === 'fail' || f.severity === 'warn' || f.severity === 'info',
    )
    .map((f) => ({
      id: `${f.check}|${f.subject.id}|${f.title}`,
      severity:
        f.severity === 'fail'
          ? ('problem' as const)
          : f.severity === 'warn'
            ? ('needs-you' as const)
            : ('note' as const),
      title: f.title,
      text: f.detail ?? '',
      action: f.action?.label ?? f.fix.text,
      to: f.fix.link?.startsWith('/') ? f.fix.link : '/doctor',
    }));
}

/** The timeline page as the Bulletin chart reads it. */
export function timelineView(page: Schemas['Timeline'], nowMs: number): OverviewTimeline {
  const ms = (t: string | undefined): number | undefined =>
    t ? Date.parse(t) : undefined;
  return {
    rows: page.rows.map((r) => ({
      key: r.key,
      machine: r.machine_name,
      label: r.slot === undefined ? 'waiting' : `slot ${r.slot}`,
      waiting: r.slot === undefined,
    })),
    bars: page.bars.map((b) => ({
      id: b.id,
      rowKey: b.row_id,
      state: b.state,
      label: b.label,
      startMs: Date.parse(b.start),
      endMs: ms(b.end),
      waitFromMs: ms(b.wait_from),
      to: b.job_id === undefined ? undefined : jobPath(b.job_id),
    })),
    fromMs: Date.parse(page.from),
    toMs: Date.parse(page.to),
    nowMs,
  };
}

export { labelsInUse };
