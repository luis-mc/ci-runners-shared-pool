// CRSP511 wave 4: the Bulletin pool map, part 1 of the prototype's PoolTree: the title, the seven gates with the number
// of jobs stopped at each, the demand tree (repositories and their jobs) with the gate each waiting job stopped at, the
// supply tree (systems, machines and their slots with the job in each), and the gates legend. Not yet ported: the
// wires between the trees, the Map / Tree / Table switch, Pause, and picking a node for the Details pane.
import type { OverviewScreenData } from '../../registry';
import { poolMap, type DemandJob, type SupplyMachine } from './mapModel';
import { MAP_WORDS as W } from './mapWords';

const GLYPH = { warn: '◷', time: '◔', info: '●' } as const;

function JobRow({ job, last }: { job: DemandJob; last: boolean }) {
  const reason = W.reasons[job.word] ?? job.word;
  return (
    <li className="bulletin-map__row" data-kind="job" data-tone={job.tone}>
      <span className="bulletin-map__name">
        <span className="bulletin-map__guide" aria-hidden="true">
          {last ? '└─ · ' : '├─ · '}
        </span>
        <span className="bulletin-map__glyph" aria-hidden="true">
          {GLYPH[job.tone]}
        </span>{' '}
        {job.name}
      </span>
      <span className="bulletin-map__gate" data-tone={job.tone} title={reason}>
        {job.gate ? `${job.gate} ` : ''}
        {reason}
      </span>
    </li>
  );
}

function MachineRows({ m, last }: { m: SupplyMachine; last: boolean }) {
  const stem = last ? '   ' : '│  ';
  return (
    <>
      <li className="bulletin-map__row" data-kind="machine" data-online={m.online}>
        <span className="bulletin-map__guide" aria-hidden="true">
          {last ? '└─ ▾ ' : '├─ ▾ '}
        </span>
        <span className="bulletin-map__glyph" aria-hidden="true">
          {m.online ? '●' : '✕'}
        </span>{' '}
        <strong>{m.name}</strong>{' '}
        <span className="bulletin-map__dim">
          {m.online ? `${m.used}/${m.total}` : W.offline}
        </span>
      </li>
      {m.slots.map((s, i) => (
        <li key={s.n} className="bulletin-map__row" data-kind="slot" data-busy={!!s.job}>
          <span className="bulletin-map__guide" aria-hidden="true">
            {stem}
            {i === m.slots.length - 1 ? '└─ · ' : '├─ · '}
          </span>
          <span className="bulletin-map__glyph" aria-hidden="true">
            {s.job ? '■' : '□'}
          </span>{' '}
          {W.slot} {s.n}{' '}
          {s.job ? (
            <span className="bulletin-map__job">
              <span aria-hidden="true">◂ </span>
              {s.job}
            </span>
          ) : (
            <span className="bulletin-map__dim">{W.free}</span>
          )}
        </li>
      ))}
    </>
  );
}

export function PoolMap({ data }: { data: OverviewScreenData }) {
  const map = poolMap(data);
  return (
    <section className="bulletin-map" aria-labelledby="bulletin-map-title">
      <div className="bulletin-map__head">
        <h2 id="bulletin-map-title">
          <span aria-hidden="true">┌─ </span>
          {W.title}
        </h2>
      </div>
      <ol className="bulletin-map__gates" aria-label={W.gatesLabel}>
        {map.gates.map((g) => (
          <li key={g.key} data-zero={g.count === 0}>
            <span className="bulletin-map__no" aria-hidden="true">
              {g.n}
            </span>{' '}
            {W.gates[g.key].name} <strong>{g.count}</strong>
          </li>
        ))}
      </ol>
      <div className="bulletin-map__body">
        <div className="bulletin-map__trees">
          <div className="bulletin-map__demand">
            <p className="bulletin-map__colh">
              <span>{W.demand}</span>
              <span>{W.gatesTitle}</span>
            </p>
            <ul className="bulletin-map__tree" aria-label={W.demand}>
              {map.demand.map((r) => (
                <li key={r.name}>
                  <p className="bulletin-map__row" data-kind="repository">
                    <span className="bulletin-map__guide" aria-hidden="true">
                      ▾{' '}
                    </span>
                    <span className="bulletin-map__glyph" aria-hidden="true">
                      ✓
                    </span>{' '}
                    {r.name} <span className="bulletin-map__crsp">crsp</span>
                  </p>
                  <ul>
                    {r.jobs.map((j, i) => (
                      <JobRow key={j.id} job={j} last={i === r.jobs.length - 1} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
          <div className="bulletin-map__supply">
            <p className="bulletin-map__colh">
              <span>{W.supply}</span>
            </p>
            <ul className="bulletin-map__tree" aria-label={W.supply}>
              <li className="bulletin-map__row" data-kind="pool">
                <span className="bulletin-map__guide" aria-hidden="true">
                  ▾{' '}
                </span>
                <span className="bulletin-map__crsp" aria-hidden="true">
                  ◆
                </span>{' '}
                crsp
              </li>
              {map.supply.map((s, si) => (
                <li key={`${s.os} ${s.arch}`}>
                  <p className="bulletin-map__row" data-kind="system">
                    <span className="bulletin-map__guide" aria-hidden="true">
                      {si === map.supply.length - 1 ? '└─ ▾ ' : '├─ ▾ '}
                    </span>
                    {W.os[s.os] ?? s.os} {s.arch}{' '}
                    <span className="bulletin-map__dim">
                      {W.machines(s.machines.length)}
                    </span>
                  </p>
                  <ul>
                    {s.machines.map((m, i) => (
                      <MachineRows key={m.id} m={m} last={i === s.machines.length - 1} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <aside className="bulletin-map__pane" aria-labelledby="bulletin-map-details">
          <h3 id="bulletin-map-details">{W.details}</h3>
          <ol className="bulletin-map__legend">
            {map.gates.map((g) => (
              <li key={g.key}>
                <span className="bulletin-map__no" aria-hidden="true">
                  {g.n}
                </span>{' '}
                <strong>{W.gates[g.key].name}</strong> {W.gates[g.key].passes}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}
