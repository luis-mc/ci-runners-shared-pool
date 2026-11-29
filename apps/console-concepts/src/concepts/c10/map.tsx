// The overview: the pool as a map. Queue above, the pool node, machine nodes below, joined by box-drawing rails.
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Job, Machine } from '../../data.ts';
import { fmt } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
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

type P = Pick<ConceptProps, 'data' | 'ui' | 'href'>;

const jobTitle = (j: Job) => `${j.workflow} / ${j.name}`;

function NeedsYou({ data, ui, href }: P) {
  return (
    <section aria-labelledby="c10-needs" className="c10-needs">
      <h2 id="c10-needs">
        <span aria-hidden="true">{TONE_GLYPH.needs} </span>
        {ui.sections.needsYou} <span className="c10-num">{data.needsYou.length}</span>
      </h2>
      {data.needsYou.length === 0 ? (
        <p>{ui.empty.needsYou}</p>
      ) : (
        <ul>
          {data.needsYou.map((n) => (
            <li key={n.id}>
              <span aria-hidden="true" className="c10-glyph c10-tone-needs">
                {TONE_GLYPH.needs}
              </span>
              <span>{n.text}</span>
              <Link className="c10-btn" to={href(n.screen)}>
                {n.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Queue({ data, ui }: P) {
  const queued = data.jobs.filter((j) => j.state === 'queued');
  return (
    <section aria-labelledby="c10-queue" className="c10-queue">
      <h2 id="c10-queue">{ui.sections.nextToStart}</h2>
      <p className="c10-muted">{ui.hints.nextToStart}</p>
      {queued.length === 0 ? (
        <p>{ui.empty.queue}</p>
      ) : (
        <ul className="c10-marks">
          {queued.map((j, i) => (
            <li key={j.id} className="c10-mark" style={{ '--i': i } as CSSProperties}>
              <span aria-hidden="true" className="c10-glyph c10-tone-quiet">
                {jobGlyph.queued}
              </span>
              <span className="c10-mark__title">{jobTitle(j)}</span>
              <span className="c10-muted">{j.repository}</span>
              <span className="c10-mark__why">
                {j.waitReason ? ui.waitShort[j.waitReason] : ''}, {fmt.duration(j.waited)}
              </span>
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
    <section aria-labelledby="c10-pool" className="c10-pool">
      <span aria-hidden="true" className="c10-pool__in">
        ┬
      </span>
      <div className="c10-pool__node">
        <h2 id="c10-pool">
          <span aria-hidden="true">● </span>
          {ui.product} <span className="c10-muted">{ui.sections.pool}</span>
        </h2>
        <dl className="c10-tiles">
          {tiles.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="c10-num">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <span aria-hidden="true" className="c10-pool__out">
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
    <li className={`c10-node c10-node--${tone}`} data-state={m.state}>
      <span aria-hidden="true" className="c10-conn c10-conn--h">
        ┬
      </span>
      <span aria-hidden="true" className="c10-conn c10-conn--v">
        └─
      </span>
      <div className="c10-node__body">
        <h3 className="c10-node__name">
          <Link to={href('machine')}>{m.name}</Link>
        </h3>
        <p className="c10-node__state">
          <Tag tone={tone} glyph={machineGlyph(m)}>
            {ui.machineState[m.state]}
          </Tag>
        </p>
        <p className="c10-muted">
          {ui.os[m.os]}, {m.cpu}
        </p>
        <p className="c10-node__slots">
          <Slots m={m} busyIds={busy} />
        </p>
        <LoadBar m={m} />
        {running.length > 0 ? (
          <ul className="c10-flow">
            {running.map((j, i) => (
              <li key={j.id} style={{ '--i': i } as CSSProperties}>
                <span
                  aria-hidden="true"
                  className="c10-glyph c10-tone-note c10-flow__dot"
                >
                  {jobGlyph.running}
                </span>
                <span className="c10-flow__title">{jobTitle(j)}</span>
                <span className="c10-num c10-muted">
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
    <section aria-labelledby="c10-doctor">
      <h2 id="c10-doctor">{ui.sections.doctor}</h2>
      {data.findings.length === 0 ? (
        <p>{ui.empty.findings}</p>
      ) : (
        <ul className="c10-findings">
          {data.findings.map((f) => (
            <li
              key={f.id}
              className={`c10-finding c10-finding--${severityTone[f.severity]}`}
            >
              <Tag tone={severityTone[f.severity]}>{ui.severity[f.severity]}</Tag>
              <div>
                <p className="c10-finding__title">{f.title}</p>
                <p className="c10-muted">{f.text}</p>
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
      <Queue {...p} />
      <PoolNode {...p} />
      <section aria-labelledby="c10-machines" className="c10-machines">
        <div className="c10-row">
          <h2 id="c10-machines">{ui.sections.machines}</h2>
          <Link className="c10-btn c10-btn--quiet" to={href('machines')}>
            {ui.actions.seeAll}
          </Link>
        </div>
        {data.machines.length === 0 ? (
          <p>{ui.empty.machines}</p>
        ) : (
          <ul className="c10-map">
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
