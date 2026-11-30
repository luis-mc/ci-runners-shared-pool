// The overview: the pool as a map. Queue above, the pool node, machine nodes below, joined by box-drawing rails.
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Job, Machine } from '../../data.ts';
import { fmt } from '../../data.ts';
import type { ConceptProps, LayoutProps } from '../../screens.ts';
import { StepBoard } from '../../parts/index.ts';
import {
  LoadBar,
  Slots,
  Tag,
  TONE_GLYPH,
  jobGlyph,
  machineGlyph,
  machineTone,
  severityTone,
} from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href'> & { env: LayoutProps };

const jobTitle = (j: Job) => `${j.workflow} / ${j.name}`;

function NeedsYou({ data, ui, href }: P) {
  return (
    <section aria-labelledby="pm-needs" className="pm-needs">
      <h2 id="pm-needs">
        <span aria-hidden="true">{TONE_GLYPH.needs} </span>
        {ui.sections.needsYou} <span className="pm-num">{data.needsYou.length}</span>
      </h2>
      {data.needsYou.length === 0 ? (
        <p>{ui.empty.needsYou}</p>
      ) : (
        <ul>
          {data.needsYou.map((n) => (
            <li key={n.id}>
              <span aria-hidden="true" className="pm-glyph pm-tone-needs">
                {TONE_GLYPH.needs}
              </span>
              <span>{n.text}</span>
              <Link className="pm-btn" to={href(n.screen)}>
                {n.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PoolNode({ data, ui }: P) {
  const s = data.summary;
  const t = ui.tiles;
  const tiles: [string, string][] = [
    [t.machinesOnline, `${s.machinesOnline} / ${s.machinesTotal}`],
    [t.slotsBusy, `${s.slotsBusy} / ${s.slotsTotal}`],
    [t.queue, String(s.queueLength)],
    [t.jobsToday, fmt.num(s.jobsToday)],
    [t.minutesSaved, fmt.num(s.minutesSaved)],
    [t.moneySaved, fmt.money(s.savedCents)],
  ];
  return (
    <section aria-labelledby="pm-pool" className="pm-pool">
      <span aria-hidden="true" className="pm-pool__in">
        ┬
      </span>
      <div className="pm-pool__node">
        <h2 id="pm-pool">
          <span aria-hidden="true">● </span>
          {ui.product} <span className="pm-muted">{ui.sections.pool}</span>
        </h2>
        <dl className="pm-tiles">
          {tiles.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="pm-num">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <span aria-hidden="true" className="pm-pool__out">
        ┬
      </span>
    </section>
  );
}

function Node({ m, data, ui, href }: { m: Machine } & P) {
  const slots = data.runners.filter((r) => r.machineId === m.id);
  const busy = slots.map((r) => r.jobId !== null);
  const running = data.jobs.filter((j) => j.state === 'running' && j.machine === m.name);
  const tone = machineTone(m);
  return (
    <li className={`pm-node pm-node--${tone}`} data-state={m.state}>
      <span aria-hidden="true" className="pm-conn pm-conn--h">
        ┬
      </span>
      <span aria-hidden="true" className="pm-conn pm-conn--v">
        └─
      </span>
      <div className="pm-node__body">
        <h3 className="pm-node__name">
          <Link to={href('machine')}>{m.name}</Link>
        </h3>
        <p className="pm-node__state">
          <Tag tone={tone} glyph={machineGlyph(m)}>
            {ui.machineState[m.state]}
          </Tag>
        </p>
        <p className="pm-muted">
          {ui.os[m.os]}, {m.cpu}
        </p>
        <p className="pm-node__slots">
          <Slots m={m} busyIds={busy} />
        </p>
        <LoadBar m={m} />
        {running.length > 0 ? (
          <ul className="pm-flow">
            {running.map((j, i) => (
              <li key={j.id} style={{ '--i': i } as CSSProperties}>
                <span aria-hidden="true" className="pm-glyph pm-tone-note pm-flow__dot">
                  {jobGlyph.running}
                </span>
                <span className="pm-flow__title">{jobTitle(j)}</span>
                <span className="pm-num pm-muted">
                  {j.progress === null ? '' : fmt.percent(j.progress)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

function Doctor({ data, ui }: P) {
  return (
    <section aria-labelledby="pm-doctor">
      <h2 id="pm-doctor">{ui.sections.doctor}</h2>
      {data.findings.length === 0 ? (
        <p>{ui.empty.findings}</p>
      ) : (
        <ul className="pm-findings">
          {data.findings.map((f) => (
            <li
              key={f.id}
              className={`pm-finding pm-finding--${severityTone[f.severity]}`}
            >
              <Tag tone={severityTone[f.severity]}>{ui.severity[f.severity]}</Tag>
              <div>
                <p className="pm-finding__title">{f.title}</p>
                <p className="pm-muted">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Overview(p: P) {
  const { data, ui, href } = p;
  return (
    <>
      <NeedsYou {...p} />
      <section className="pm-queue">
        <StepBoard env={p.env} scope="overview" id="pm-board-overview" />
      </section>
      <PoolNode {...p} />
      <section aria-labelledby="pm-machines" className="pm-machines">
        <div className="pm-row">
          <h2 id="pm-machines">{ui.sections.machines}</h2>
          <Link className="pm-btn pm-btn--quiet" to={href('machines')}>
            {ui.actions.seeAll}
          </Link>
        </div>
        {data.machines.length === 0 ? (
          <p>{ui.empty.machines}</p>
        ) : (
          <ul className="pm-map">
            {data.machines.map((m) => (
              <Node key={m.id} m={m} {...p} />
            ))}
          </ul>
        )}
      </section>
      <Doctor {...p} />
    </>
  );
}
