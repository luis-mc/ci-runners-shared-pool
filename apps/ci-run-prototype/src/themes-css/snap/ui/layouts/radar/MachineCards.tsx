// The machine cards of the Radar Overview (CRSP508 wave 3, D162: the review prototype's cards, ported): three to a row
// on a wide screen, each with the machine and its pool size, a state word when it does not take jobs, CPU and Memory
// as block meters of the pool size, its slots as cells with the jobs it runs, and the link to its page.
import { Link } from 'react-router-dom';
import type { ScreenJob, ScreenMachine } from '../registry';
import type { OrbitModel } from './orbitData';
import { RadarSection } from './RadarSection';
import { WORDS } from './overviewWords';

/** A meter as ten blocks: █ used, ░ free, · when the value is not known. */
export function blocks(pct: number | null, n = 10): string {
  if (pct === null) return '·'.repeat(n);
  const f = Math.round((Math.max(0, Math.min(100, pct)) / 100) * n);
  return '█'.repeat(f) + '░'.repeat(n - f);
}

const tenth = (v: number) => String(Math.round(v * 10) / 10);

export interface MeterLine {
  label: string;
  text: string;
  percent: number | null;
}

/** CPU and Memory of the pool size of a machine; not known when the pool size is not set. */
export function metersOf(m: ScreenMachine): { cpu: MeterLine; memory: MeterLine } {
  const w = WORDS.cards;
  const cpus = m.settings.pool_cpus ?? 0;
  const gib = m.settings.pool_memory_gib ?? 0;
  if (cpus <= 0 || gib <= 0)
    return {
      cpu: { label: w.cpu, text: w.notKnown, percent: null },
      memory: { label: w.memory, text: w.notKnown, percent: null },
    };
  const cpuPct = m.load?.cpu_pct ?? 0;
  const memPct = m.load?.memory_pct ?? 0;
  return {
    cpu: {
      label: w.cpu,
      text: w.of(tenth((cpus * cpuPct) / 100), String(cpus)),
      percent: cpuPct,
    },
    memory: {
      label: w.memory,
      text: w.of(tenth((gib * memPct) / 100), `${gib} GiB`),
      percent: memPct,
    },
  };
}

function Meter({ line }: { line: MeterLine }) {
  return (
    <div
      className="rdr-meter"
      data-over={line.percent !== null && line.percent > 85 ? 'true' : undefined}
    >
      <span className="rdr-meter__label">{line.label}</span>
      <code aria-hidden="true">{blocks(line.percent)}</code>
      <span>{line.text}</span>
    </div>
  );
}

export function MachineCards({
  machines,
  running,
  model,
}: {
  machines: readonly ScreenMachine[];
  running: readonly ScreenJob[];
  model: OrbitModel;
}) {
  const w = WORDS.cards;
  return (
    <RadarSection
      title={w.title}
      count={machines.length}
      cli={w.cli}
      className="rdr-machines"
    >
      <ul className="rdr-cards">
        {machines.map((m) => {
          const cpus = m.settings.pool_cpus ?? 0;
          const gib = m.settings.pool_memory_gib ?? 0;
          const title = cpus > 0 && gib > 0 ? `${m.name} ${w.size(cpus, gib)}` : m.name;
          const status =
            !m.online || m.state === 'offline'
              ? w.offline
              : m.state === 'drained' || m.state === 'draining' || m.state === 'paused'
                ? w.notTaking
                : null;
          const { cpu, memory } = metersOf(m);
          const slots = model.machines.find((x) => x.rawId === m.id)?.slots ?? [];
          const jobs = running
            .filter((j) => j.machine_id === m.id)
            .map((j) => j.job_name)
            .join(', ');
          return (
            <li key={m.id} className="rdr-card">
              <h3>
                <Link to={`/setup/pool/machines/${encodeURIComponent(m.id)}`}>
                  {title}
                </Link>
              </h3>
              {status ? (
                <span className="rdr-status" data-tone="warn">
                  <span aria-hidden="true">◷</span> {status}
                </span>
              ) : null}
              <Meter line={cpu} />
              <Meter line={memory} />
              <p className="rdr-dim">
                {slots.length > 0 ? (
                  <span className="rdr-cells" aria-hidden="true">
                    {slots.map((s) => (s.job ? '■' : '□')).join('')}
                  </span>
                ) : null}{' '}
                {jobs}
              </p>
              <Link
                className="rdr-card__open"
                to={`/pool/machines/${encodeURIComponent(m.id)}`}
              >
                {w.open}
              </Link>
            </li>
          );
        })}
      </ul>
    </RadarSection>
  );
}
