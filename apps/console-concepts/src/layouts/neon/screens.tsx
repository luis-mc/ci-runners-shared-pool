// Neon: the seven page screens (design/neon.md, section 3). Overview and Pool carry the shared parts; Setup screens
// hold no live job data. Every word comes from `ui` and the page data.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Block, Timeline, TimelineSpan } from '../../data.ts';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../../parts/index.ts';
import { stepModel } from '../../steps.ts';
import {
  Btn,
  Card,
  Folded,
  GoLink,
  JobChip,
  KeyTile,
  Meter,
  Rows,
  SearchPill,
  Segment,
  StateChip,
  Tick,
  ToneChip,
  Toggles,
  jobRole,
  machineState,
  type P,
  type Role,
} from './parts.tsx';

export const envOf = (p: P): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.graph,
  useGraphClock: p.useGraphClock,
  href: p.href,
});

const remember = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string, v: string) => {
  try {
    window.localStorage.setItem(key, v);
  } catch {
    // The choice still holds for this visit.
  }
};

// ---------------------------------------------------------------------------------------------- the chart

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

/** The colour of a span and of its legend chip. A running job is lit green here (G14); a forecast has no fill. */
function spanRole(state: TimelineSpan['state']): Role {
  switch (state) {
    case 'running':
      return 'ok';
    case 'done':
      return 'info';
    case 'failed':
    case 'timer_ran_out':
    case 'no_runner_fits':
      return 'problem';
    case 'forecast':
      return 'off';
    default:
      return 'waiting';
  }
}

function Span({ s, t, live }: { s: TimelineSpan; t: Timeline; live: boolean }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="nn-span"
      data-kind={s.kind}
      data-r={spanRole(s.state)}
      data-running={s.kind === 'running' && live ? 'true' : undefined}
      data-live={s.kind === 'running' && live ? 'true' : undefined}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start, t),
          '--len': pct(Math.max(end - s.start, 2), t),
        } as CSSProperties
      }
    >
      <span className="nn-span__in">
        <span aria-hidden="true">{s.glyph}</span>
        <span>{s.label}</span>
      </span>
    </span>
  );
}

function Chart({ t }: { t: Timeline }) {
  const [table, setTable] = useState(false);
  const vp = useRef<HTMLDivElement>(null);
  const nowAt = () => {
    const el = vp.current;
    if (!el) return;
    const frac = t.nowMinute / t.windowMinutes;
    el.scrollTo({ left: Math.max(0, el.scrollWidth * frac - el.clientWidth / 2) });
  };
  const by = (dir: 1 | -1) => {
    const el = vp.current;
    if (el) el.scrollBy({ left: dir * (el.clientWidth / 2) });
  };
  let breathing = 0;
  return (
    <>
      <div className="nn-chart__ctl">
        <p className="nn-legend">
          <span className="nn-dim">{t.legendTitle}</span>
          {t.legend.map((l) => (
            <span
              key={l.state}
              className="nn-chip"
              data-r={spanRole(l.state)}
              data-kind={l.state === 'forecast' ? 'forecast' : undefined}
            >
              <span className="nn-glyph" aria-hidden="true">
                {l.glyph}
              </span>
              <span className="nn-chip__t">{l.word}</span>
            </span>
          ))}
        </p>
        {table ? null : (
          <span className="nn-card__ctl">
            <Btn onClick={() => by(-1)}>{t.scroll.left}</Btn>
            <Btn onClick={() => by(1)}>{t.scroll.right}</Btn>
            <Btn onClick={nowAt}>{t.scroll.auto}</Btn>
          </span>
        )}
        <Btn aria-pressed={table} onClick={() => setTable((o) => !o)}>
          {t.showAsTable}
        </Btn>
      </div>
      {table ? (
        <Rows
          caption={t.label}
          columns={t.columns}
          rows={t.rows.map((r) => ({
            key: r.id,
            cells: [r.slot, r.job, r.state, r.start, r.end],
          }))}
        />
      ) : (
        <div className="nn-chart__vp" ref={vp} role="img" aria-label={t.label}>
          <div className="nn-chart__in">
            <div className="nn-chart__axis">
              {t.ticks.map((x) => (
                <span
                  key={x.minute}
                  style={{ '--at': pct(x.minute, t) } as CSSProperties}
                >
                  {x.label}
                </span>
              ))}
              <span
                className="nn-chart__now"
                style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
              >
                {t.nowLabel}
              </span>
            </div>
            <div className="nn-chart__body">
              <span className="nn-chart__marks" aria-hidden="true">
                {t.ticks.map((x) => (
                  <i
                    key={x.minute}
                    className="nn-chart__mark"
                    style={{ '--at': pct(x.minute, t) } as CSSProperties}
                  />
                ))}
                <i
                  className="nn-chart__line"
                  style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
                />
              </span>
              {t.machines.map((m) => (
                <div key={m.machineId} className="nn-chart__machine">
                  <h3>{m.name}</h3>
                  {[...m.slots, m.waiting].map((slot) => (
                    <div key={slot.id} className="nn-chart__row">
                      <span className="nn-chart__label">{slot.label}</span>
                      <span className="nn-chart__track">
                        {slot.spans.map((s) => (
                          <Span
                            key={s.id}
                            s={s}
                            t={t}
                            live={s.kind === 'running' && breathing++ < 12}
                          />
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function meterRole(percent: number | null, budget: number | undefined): Role {
  if (percent === null || budget === undefined) return 'ok';
  if (percent > budget) return 'problem';
  if (percent >= budget - 10) return 'waiting';
  return 'ok';
}

export function Overview(p: P & { once: boolean }) {
  const { data, ui } = p;
  const o = data.overview;
  const cli = ui.shell.cli;
  const n = data.needsYou.length;
  const tiles = [...o.countTiles, ...o.savingsTiles];
  return (
    <>
      <section className="nn-hero" aria-labelledby="nn-hero-h">
        <div className="nn-hero__say">
          <p className="nn-kicker">
            <span aria-hidden="true">◆</span> {ui.sections.pool}
          </p>
          <h2
            id="nn-hero-h"
            className="nn-hero__h nn-tube nn-tube--halo"
            data-once={p.once ? 'true' : undefined}
          >
            {p.nav.header.status}
          </h2>
          <p className="nn-hero__sub">
            <StateChip role="note" glyph="●" live>
              {p.nav.header.live}
            </StateChip>
            <span className="nn-faint">
              {ui.asOfLabel} {data.asOf}{' '}
              <span className="nn-caret" aria-hidden="true">
                ▍
              </span>
            </span>
          </p>
        </div>
        <div className="nn-hero__need">
          <h3 className="nn-need__h">
            <span className="nn-count nn-count--fill" data-r="waiting">
              <Tick v={String(n)} />
            </span>
            {ui.sections.needsYou}
          </h3>
          {n === 0 ? (
            <p className="nn-hero__empty">
              <span aria-hidden="true">✓</span> {ui.empty.needsYou}
            </p>
          ) : (
            <ul className="nn-need">
              {data.needsYou.map((x) => (
                <li key={x.id}>
                  <span className="nn-need__t">
                    <span className="nn-warn" aria-hidden="true">
                      ◷
                    </span>{' '}
                    {x.text}
                  </span>
                  <Link className="nn-btn nn-btn--plain" to={p.href(x.screen)}>
                    {x.action}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="nn-strip">
        {tiles.map((t, i) => (
          <KeyTile
            key={t.id}
            tile={t}
            href={p.href}
            role={t.id === 'running' ? 'ok' : t.id === 'starting' ? 'note' : undefined}
            live={t.id === 'running'}
            index={i}
            once={p.once}
          />
        ))}
      </div>

      <div className="nn-split">
        <section
          className="nn-card nn-card--board"
          data-a="note"
          aria-label={ui.steps.title}
        >
          <PartsLive env={envOf(p)}>
            <StepBoard env={envOf(p)} scope="overview" id="nn-board-overview" />
          </PartsLive>
        </section>
        <div className="nn-stack">
          <Card head={o.bestNext} id="nn-best" cliLabel={cli} tone="accent">
            <p className="nn-best__line">{o.bestNext.line}</p>
            <p className="nn-saves">{o.bestNext.saves}</p>
            <div>
              <GoLink item={o.bestNext.link} href={p.href} kind="plain" />
            </div>
          </Card>
          <Card head={o.nextToStart} id="nn-next" cliLabel={cli} tone="note">
            {o.nextToStart.rows.length === 0 ? (
              <p className="nn-dim">{o.nextToStart.empty}</p>
            ) : (
              <ul className="nn-list">
                {o.nextToStart.rows.map((r) => (
                  <li key={r.id}>
                    <span className="nn-strong">{r.job}</span>
                    <ToneChip tone={r.tone}>{r.status}</ToneChip>
                    <span className="nn-dim">{r.when}</span>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <GoLink item={o.nextToStart.link} href={p.href} kind="plain" />
            </div>
          </Card>
          <Card head={o.routing} id="nn-routing" cliLabel={cli} tone="ok">
            {o.routing.labels.length === 0 ? (
              <p className="nn-dim">{o.routing.empty}</p>
            ) : (
              <ul className="nn-tags">
                {o.routing.labels.map((l) => (
                  <li key={l} className="nn-tag">
                    {l}
                  </li>
                ))}
              </ul>
            )}
            <div>
              <GoLink item={o.routing.link} href={p.href} kind="plain" />
            </div>
          </Card>
        </div>
      </div>

      <Card head={o.machines} id="nn-machines" cliLabel={cli} tone="accent">
        {o.machines.cards.length === 0 ? (
          <p className="nn-dim">
            {o.machines.empty} <GoLink item={o.machines.addLink} href={p.href} />
          </p>
        ) : (
          <ul className="nn-machines">
            {o.machines.cards.map((c) => {
              const m = data.machines.find((x) => x.id === c.machineId);
              const st = m ? machineState(ui.machineState[m.state], ui) : null;
              const over =
                (c.cpu.percent !== null &&
                  m?.loadBudget !== undefined &&
                  c.cpu.percent > m.loadBudget) ||
                (c.memory.percent !== null &&
                  m?.memoryBudget !== undefined &&
                  c.memory.percent > m.memoryBudget);
              // The block takes its colour from what it needs: offline or not taking jobs needs you, over budget is a problem.
              const tone: Role =
                st && (st.role === 'offline' || st.role === 'waiting')
                  ? 'waiting'
                  : over
                    ? 'problem'
                    : 'ok';
              return (
                <li key={c.machineId} className="nn-mach" data-r={tone}>
                  <p className="nn-mach__h">
                    <strong className="nn-mach__n">{c.title}</strong>
                    {c.status && st ? (
                      <StateChip role={st.role} glyph={st.glyph}>
                        {c.status}
                      </StateChip>
                    ) : null}
                  </p>
                  <Meter
                    meter={c.cpu}
                    role={
                      tone === 'waiting'
                        ? 'waiting'
                        : meterRole(c.cpu.percent, m?.loadBudget)
                    }
                  />
                  <Meter
                    meter={c.memory}
                    role={
                      tone === 'waiting'
                        ? 'waiting'
                        : meterRole(c.memory.percent, m?.memoryBudget)
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card head={o.timeline.section} id="nn-chart" cliLabel={cli} tone="info">
        <Chart t={o.timeline} />
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- machines

export function Machines(p: P) {
  const m = p.data.machinesList;
  const cli = p.ui.shell.cli;
  const [q, setQ] = useState('');
  const [chip, setChip] = useState<string | undefined>(undefined);
  const rows = m.rows.filter((r) =>
    r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <div className="nn-tools">
        <SearchPill label={m.search} placeholder={m.search} value={q} onChange={setQ} />
        <Toggles
          label={m.chips.label}
          chips={m.chips.chips}
          cliLabel={cli}
          value={chip}
          onPick={setChip}
        />
        <span className="nn-dim nn-tools__count">{m.countText}</span>
      </div>
      <Card head={m.section} id="nn-list" cliLabel={cli} tone="accent">
        {rows.length === 0 ? (
          <p className="nn-dim">{m.empty}</p>
        ) : (
          <Rows
            caption={m.caption}
            columns={m.columns}
            rows={rows.map((r) => {
              const st = machineState(r.state, p.ui);
              return {
                key: r.id,
                role: st.role,
                cells: [
                  <Link key="n" data-jk className="nn-name" to={p.href('machine')}>
                    {r.name}
                  </Link>,
                  <span key="s" className="nn-dim">
                    {r.system}
                  </span>,
                  <span key="p" className="nn-pool">
                    {r.poolCpu.percent === null ? (
                      <StateChip role="waiting" glyph="◷">
                        {r.poolCpu.text}
                      </StateChip>
                    ) : (
                      <>
                        <Meter meter={r.poolCpu} role="info" short />
                        <Meter meter={r.poolMemory} role="info" short />
                      </>
                    )}
                  </span>,
                  r.budget,
                  <StateChip key="st" role={st.role} glyph={st.glyph}>
                    {r.state}
                  </StateChip>,
                  <Link key="a" className="nn-btn nn-btn--plain" to={p.href('machine')}>
                    {r.action.label}
                  </Link>,
                ],
              };
            })}
          />
        )}
        {m.rows.length === 0 ? (
          <GoLink item={m.primary} href={p.href} kind="primary" />
        ) : null}
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

const UPTIME_FIRST = 5;

function BlockView({ b, p, group }: { b: Block; p: P; group: string }) {
  const [all, setAll] = useState(false);
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="nn-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'nn-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <div className="nn-strip nn-strip--three">
          {b.tiles.map((t) => (
            <KeyTile key={t.id} tile={t} href={p.href} role="ok" index={0} />
          ))}
        </div>
      );
    case 'table': {
      const rows = all ? b.rows : b.rows.slice(0, UPTIME_FIRST);
      return (
        <>
          <Rows
            caption={b.caption}
            columns={b.columns}
            rows={rows.map((r, i) => ({ key: `${i}`, cells: [...r] }))}
          />
          {b.rows.length > UPTIME_FIRST && !all ? (
            <Btn kind="text" onClick={() => setAll(true)}>
              {p.ui.actions.seeAll}
            </Btn>
          ) : null}
        </>
      );
    }
    case 'choice':
      return b.options.length >= 4 ? (
        <fieldset className="nn-fieldset">
          <legend>{b.label}</legend>
          <div className="nn-seg nn-seg--radio">
            {b.options.map((o) => (
              <label key={o.label} className="nn-seg__radio">
                <input
                  type="radio"
                  name={`${group}-${b.label}`}
                  defaultChecked={o.selected}
                />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <fieldset className="nn-fieldset">
          <legend>{b.label}</legend>
          <div className="nn-radios">
            {b.options.map((o) => (
              <label key={o.label} className="nn-radio">
                <input
                  type="radio"
                  name={`${group}-${b.label}`}
                  defaultChecked={o.selected}
                />
                <span className="nn-radio__t">
                  <strong>{o.label}</strong>
                  {o.help ? <small className="nn-dim">{o.help}</small> : null}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      );
    case 'field':
      return (
        <label className="nn-field">
          <span>{b.label}</span>
          <span className="nn-field__in">
            <input type="text" inputMode="numeric" defaultValue={b.value} size={6} />
            {b.unit ? <span className="nn-dim">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="nn-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="nn-switch">
          <input type="checkbox" role="switch" defaultChecked={b.on} />
          <span className="nn-switch__track" aria-hidden="true" />
          <span>
            <strong>{b.label}</strong> <span className="nn-dim">{b.text}</span>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="nn-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="nn-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return <Btn kind={b.danger ? 'danger' : 'plain'}>{b.label}</Btn>;
  }
}

export function MachineScreen(p: P) {
  const m = p.data.machinePage;
  const [current, setCurrent] = useState(m.sections[0]?.id ?? '');
  const [dirty, setDirty] = useState(false);
  const [gen, setGen] = useState(0);
  const bar = useRef<HTMLUListElement>(null);

  // The section in view marks its pill; a click scrolls to its card.
  useEffect(() => {
    const els = m.sections
      .map((s) => document.getElementById(`nn-sec-${s.id}`))
      .filter((x): x is HTMLElement => x !== null);
    if (typeof IntersectionObserver === 'undefined') return;
    const seen = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          seen.set(
            e.target.id.replace('nn-sec-', ''),
            e.isIntersecting ? e.intersectionRatio : 0,
          );
        const first = m.sections.find((s) => (seen.get(s.id) ?? 0) > 0);
        if (first) setCurrent(first.id);
      },
      { rootMargin: '-120px 0px -55% 0px', threshold: [0, 0.01, 0.5] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [m.sections]);

  // On a phone the bar moves inside itself to keep the current pill in view; the page never moves sideways.
  useEffect(() => {
    const b = bar.current;
    const cur = b?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!b || !cur) return;
    const left = cur.offsetLeft - (b.clientWidth - cur.offsetWidth) / 2;
    b.scrollTo({ left: Math.max(0, left) });
  }, [current]);

  return (
    <>
      <p className="nn-dim nn-machine-hint">{m.hint}</p>
      <nav className="nn-secbar" aria-label={p.ui.shell.youAreHere}>
        <ul ref={bar}>
          {m.sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#nn-sec-${s.id}`}
                aria-current={current === s.id ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  setCurrent(s.id);
                  document
                    .getElementById(`nn-sec-${s.id}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div key={gen} className="nn-secs" onChange={() => setDirty(true)}>
        {m.sections.map((s) => (
          <section
            key={s.id}
            id={`nn-sec-${s.id}`}
            className="nn-card"
            data-sec={s.id}
            aria-labelledby={`nn-sec-${s.id}-h`}
          >
            <header className="nn-card__head">
              <h2 id={`nn-sec-${s.id}-h`}>
                <span className="nn-kick" aria-hidden="true">
                  ◆
                </span>
                {s.title}
              </h2>
            </header>
            {s.blocks.map((b, j) => (
              <BlockView key={`${s.id}-${j}`} b={b} p={p} group={s.id} />
            ))}
          </section>
        ))}
      </div>
      {dirty ? (
        <div className="nn-float" role="status">
          <span className="nn-float__t" data-r="waiting">
            <span aria-hidden="true">◷</span> {m.saveBar.unsaved}
          </span>
          <Btn
            onClick={() => {
              setDirty(false);
              setGen((g) => g + 1);
            }}
          >
            {m.saveBar.cancel}
          </Btn>
          <Btn kind="primary" onClick={() => setDirty(false)}>
            {m.saveBar.save}
          </Btn>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool

export function PoolScreen(p: P) {
  const { data, ui } = p;
  const o = data.pool;
  const cli = ui.shell.cli;
  const [view, setView] = useState<'tree' | 'board'>(() =>
    remember('neon.pool.view') === 'board' ? 'board' : 'tree',
  );
  const labelNodes = useMemo(() => {
    const out = new Set<string>();
    for (const n of data.graph.nodes)
      if (n.kind === 'label' && n.carriedBy === 0) out.add(n.name);
    return out;
  }, [data.graph]);
  const needs = o.queuePlan.rows.some((r) => r.needsYou);
  const env = envOf(p);
  return (
    <>
      <div className="nn-strip nn-strip--four">
        {o.tiles.map((t) => (
          <KeyTile
            key={t.id}
            tile={t}
            href={p.href}
            role={t.id === 'running' ? 'ok' : t.id === 'starting' ? 'note' : undefined}
            live={t.id === 'running'}
            index={0}
          />
        ))}
      </div>
      <PartsLive env={env}>
        <section className="nn-card nn-card--board" aria-label={ui.graph.title}>
          <div className="nn-boardhead">
            <h2 className="nn-boardhead__h">
              <span className="nn-kick" aria-hidden="true">
                ◆
              </span>
              {view === 'tree' ? ui.graph.title : ui.steps.title}
            </h2>
            <Segment
              label={ui.graph.view.label}
              options={[
                { id: 'tree', label: ui.graph.title },
                { id: 'board', label: ui.steps.title },
              ]}
              value={view}
              onPick={(v) => {
                const next = v === 'board' ? 'board' : 'tree';
                setView(next);
                keep('neon.pool.view', next);
              }}
            />
          </div>
          {view === 'tree' ? (
            <PoolTree env={env} id="nn-tree" />
          ) : (
            <StepBoard env={env} scope="overview" id="nn-board-pool" bare />
          )}
        </section>
      </PartsLive>

      <Card
        head={o.queuePlan}
        id="nn-queue"
        cliLabel={cli}
        {...(needs ? { role: 'waiting' as const } : {})}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p className="nn-dim">{o.queuePlan.empty}</p>
        ) : (
          <Rows
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rows={o.queuePlan.rows.map((r) => ({
              key: r.id,
              role: r.needsYou ? 'waiting' : undefined,
              cells: [
                r.position,
                <span key="j">
                  <span className="nn-name">{r.job}</span>{' '}
                  {r.needsYou ? (
                    <StateChip role="waiting" glyph="◷">
                      {r.needsYou}
                    </StateChip>
                  ) : null}
                  <span className="nn-dim nn-block">
                    {r.repository} {r.runId}
                  </span>
                </span>,
                r.why,
                r.start,
                r.place,
              ],
            }))}
          />
        )}
      </Card>

      <Folded
        head={o.machines}
        id="nn-pm"
        summary={o.machines.rows.map((r) => `${r.name} ${r.state}`).join(' · ')}
      >
        <Rows
          caption={o.machines.caption}
          columns={o.machines.columns}
          rows={o.machines.rows.map((r) => {
            const st = machineState(r.state, ui);
            return {
              key: r.id,
              role: st.role,
              cells: [
                <span key="n" className="nn-name">
                  {r.name}
                </span>,
                <StateChip key="s" role={st.role} glyph={st.glyph}>
                  {r.state}
                </StateChip>,
                r.slots,
                r.now,
              ],
            };
          })}
        />
      </Folded>

      <Folded head={o.running} id="nn-run" summary={<>{o.running.rows.length}</>}>
        <Rows
          caption={o.running.caption}
          columns={o.running.columns}
          rows={o.running.rows.map((r) => ({
            key: r.id,
            role: 'note' as const,
            cells: [
              <span key="j" className="nn-name">
                {r.job}
              </span>,
              r.place,
              <ToneChip key="s" tone={r.tone}>
                {r.state}
              </ToneChip>,
              r.timer,
            ],
          }))}
        />
      </Folded>

      <Card head={o.routing} id="nn-labels" cliLabel={cli} tone="ok">
        {o.routing.rows.length === 0 ? (
          <p className="nn-dim">{o.routing.empty}</p>
        ) : (
          <Rows
            caption={o.routing.caption}
            columns={o.routing.columns}
            rows={o.routing.rows.map((r) => ({
              key: r.label,
              cells: [
                <span key="l" className="nn-name">
                  {r.label}
                </span>,
                r.jobs,
                labelNodes.has(r.label) ? (
                  <StateChip key="r" role="waiting" glyph="◷">
                    {r.runners}
                  </StateChip>
                ) : (
                  r.runners
                ),
              ],
            }))}
          />
        )}
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

const STATES_OF: Record<string, readonly string[]> = {
  queued: ['queued', 'reserved'],
  running: ['running', 'starting'],
  done: ['succeeded', 'failed', 'timed_out', 'lost', 'cancelled'],
};

export function JobsScreen(p: P) {
  const j = p.data.jobsList;
  const cli = p.ui.shell.cli;
  const [chip, setChip] = useState('all');
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? 'jobs');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(false);
  const [why, setWhy] = useState<ReadonlySet<string>>(new Set());
  const model = useMemo(() => stepModel(p.graph, p.data), [p.graph, p.data]);
  const rows = j.rows.filter(
    (r) =>
      (chip === 'all' || (STATES_OF[chip] ?? []).includes(r.state)) &&
      `${r.name} ${r.repository} ${r.runId}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  let glows = 0;
  return (
    <>
      <div className="nn-tools">
        <Toggles
          label={j.stateChips.label}
          chips={j.stateChips.chips}
          cliLabel={cli}
          value={chip}
          onPick={setChip}
        />
        <Segment
          label={j.view.label}
          options={j.view.options}
          value={view}
          onPick={setView}
        />
        <SearchPill
          label={j.search.label}
          placeholder={j.search.placeholder}
          value={q}
          onChange={setQ}
        />
      </div>
      <div className="nn-filters">
        <button
          type="button"
          className="nn-btn nn-btn--text"
          aria-expanded={filters}
          onClick={() => setFilters((o) => !o)}
        >
          <span aria-hidden="true">{filters ? '▾' : '▸'}</span> {j.filters.toggle}
        </button>
        {filters ? (
          <div className="nn-filters__fields">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="nn-select">
                <span className="nn-dim">{f.label}</span>
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : (
          <ul className="nn-quiet">
            {j.filters.summary.map((x) => (
              <li key={x} className="nn-chip nn-chip--quiet">
                {x}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Card
        head={j.section}
        id="nn-jobs"
        cliLabel={cli}
        controls={<span className="nn-dim">{j.countText}</span>}
      >
        {rows.length === 0 ? (
          <p className="nn-dim">{p.ui.empty.jobs}</p>
        ) : (
          <Rows
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rows={rows.map((r) => {
              const open = why.has(r.id);
              const glow = r.state === 'running' && glows++ < 2;
              const run = model.homes.get(r.id)?.run;
              return {
                key: r.id,
                role: jobRole(r.state),
                cells: [
                  <span key="n">
                    <Link
                      data-jk
                      className="nn-name"
                      to={run ? `${p.href('run')}?run=${run}` : p.href('run')}
                    >
                      {r.name}
                    </Link>{' '}
                    <span className="nn-dim">
                      {r.repository} {r.runId}
                    </span>
                  </span>,
                  <JobChip key="s" state={r.state} word={r.status} glow={glow} />,
                  r.machine,
                  r.start,
                  r.why ? (
                    <button
                      key="w"
                      type="button"
                      className="nn-btn nn-btn--text"
                      aria-expanded={open}
                      onClick={() =>
                        setWhy((s) => {
                          const n = new Set(s);
                          if (n.has(r.id)) n.delete(r.id);
                          else n.add(r.id);
                          return n;
                        })
                      }
                    >
                      {j.why}
                    </button>
                  ) : null,
                ],
                extra: open && r.why ? <p className="nn-why">{r.why}</p> : null,
              };
            })}
          />
        )}
        <p className="nn-faint">{j.footer}</p>
        <div>
          <Btn kind="text">{j.export}</Btn>
        </div>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- repositories

function TickRow({
  name,
  aside,
  locked,
  checked,
  onChange,
}: {
  name: string;
  aside: string | null;
  locked: string | null;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <li className="nn-tick" data-locked={locked ? 'true' : undefined}>
      <label className="nn-check">
        <input
          type="checkbox"
          checked={checked}
          disabled={locked !== null}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>
          <span className="nn-name">{name}</span>
          {locked ? <small className="nn-faint nn-block">{locked}</small> : null}
        </span>
      </label>
      {aside ? (
        <StateChip role="waiting" glyph="◷">
          {aside}
        </StateChip>
      ) : null}
    </li>
  );
}

export function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const cli = p.ui.shell.cli;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const flip = (id: string, on: boolean) =>
    setTicked((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const needs = r.groups.find((g) => g.id === 'needs-you');
  const others = r.groups.filter((g) => g.id !== 'needs-you');
  return (
    <>
      <div className="nn-strip nn-strip--four">
        {r.tiles.map((t) => (
          <KeyTile key={t.id} tile={t} href={p.href} />
        ))}
      </div>
      <p className="nn-note">
        <span className="nn-note__t">
          <span aria-hidden="true" data-r="note">
            ●
          </span>{' '}
          {r.note.text}
        </span>
        <Btn kind="text">{r.note.action}</Btn>
      </p>
      {needs ? (
        needs.rows.length === 0 ? (
          <Folded
            head={needs.section}
            id="nn-needs"
            summary={
              <>
                <span aria-hidden="true">✓</span> {needs.empty}
              </>
            }
          >
            <p className="nn-dim">{needs.empty}</p>
          </Folded>
        ) : (
          <Card head={needs.section} id="nn-needs" cliLabel={cli} tone="waiting">
            <ul className="nn-ticks">
              {needs.rows.map((row) => (
                <TickRow
                  key={row.id}
                  name={row.name}
                  aside={row.aside}
                  locked={row.locked}
                  checked={ticked.has(row.id)}
                  onChange={(v) => flip(row.id, v)}
                />
              ))}
            </ul>
          </Card>
        )
      ) : null}
      <div className="nn-two">
        {others.map((g) => {
          const mine = g.rows.some((x) => ticked.has(x.id));
          return (
            <Card
              key={g.id}
              head={g.section}
              id={`nn-${g.id}`}
              cliLabel={cli}
              controls={
                g.action ? (
                  <Btn
                    disabled={!mine}
                    title={!mine ? (g.action.locked ?? undefined) : undefined}
                    aria-describedby={
                      !mine && g.action.locked ? `nn-${g.id}-d` : undefined
                    }
                  >
                    {g.action.label}
                  </Btn>
                ) : null
              }
            >
              {g.action?.locked ? (
                <span id={`nn-${g.id}-d`} className="nn-sr">
                  {g.action.locked}
                </span>
              ) : null}
              {g.rows.length === 0 ? (
                <p className="nn-dim">{g.empty}</p>
              ) : (
                <ul className="nn-ticks">
                  {g.rows.map((row) => (
                    <TickRow
                      key={row.id}
                      name={row.name}
                      aside={row.aside}
                      locked={row.locked}
                      checked={ticked.has(row.id)}
                      onChange={(v) => flip(row.id, v)}
                    />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
      <div className="nn-two">
        <Card head={r.githubApp} id="nn-app" cliLabel={cli} tone="info">
          <dl className="nn-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card head={r.switchPane} id="nn-switch" cliLabel={cli} tone="note">
          <p>{r.switchPane.text}</p>
          <div>
            <Btn>{r.switchPane.button}</Btn>
          </div>
        </Card>
      </div>
      <div className="nn-float">
        <span className="nn-float__t nn-dim">{r.actionBar.selected}</span>
        <Btn>{r.actionBar.add}</Btn>
        <Btn
          kind="primary"
          disabled={ticked.size === 0}
          title={ticked.size === 0 ? r.actionBar.locked : undefined}
        >
          {r.actionBar.primary}
        </Btn>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

function SureChip({ word }: { word: string }) {
  const w = word.toLowerCase();
  const [role, glyph]: [Role, string] =
    w === 'sure' ? ['ok', '✓'] : w === 'likely' ? ['note', '≈'] : ['off', '?'];
  return (
    <StateChip role={role} glyph={glyph}>
      {word}
    </StateChip>
  );
}

export function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  const cli = p.ui.shell.cli;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [first, ...rest] = s.rows;
  const max = Math.max(1, ...s.rows.map((r) => r.minutes));
  return (
    <>
      <div className="nn-tools">
        <Toggles label={s.projects.label} chips={s.projects.chips} cliLabel={cli} />
        <Segment
          label={s.views.label}
          options={s.views.options}
          value={view}
          onPick={setView}
        />
      </div>
      {!first ? (
        <Folded
          head={s.section}
          id="nn-sugg"
          summary={
            <>
              <span aria-hidden="true">✓</span> {s.empty}
            </>
          }
        >
          <p className="nn-dim">{s.empty}</p>
        </Folded>
      ) : (
        <>
          <section className="nn-first" aria-label={first.title}>
            <span className="nn-first__rank">{first.rank}</span>
            <div className="nn-first__body">
              <h2 className="nn-first__t">{first.title}</h2>
              <p>
                <span className="nn-dim">{first.fixLabel}</span> {first.fix}
              </p>
            </div>
            <div className="nn-first__facts">
              <SureChip word={first.sure} />
              <span className="nn-first__saves">{first.saves}</span>
              <span className="nn-dim">{first.who}</span>
            </div>
          </section>
          <Card head={s.section} id="nn-sugg" cliLabel={cli} tone="accent">
            <Rows
              caption={s.caption}
              columns={s.columns}
              rows={rest.map((r) => ({
                key: r.id,
                cells: [
                  <span key="r" className="nn-rank">
                    {r.rank}
                  </span>,
                  <span key="t">
                    <strong>{r.title}</strong>
                    <span className="nn-dim nn-block">
                      {r.fixLabel} {r.fix}
                    </span>
                  </span>,
                  <SureChip key="s" word={r.sure} />,
                  <span key="v" className="nn-saves-cell">
                    <span className="nn-ok">{r.saves}</span>
                    <span
                      className="nn-track nn-track--thin"
                      data-r="ok"
                      aria-hidden="true"
                      style={{ '--v': `${(r.minutes / max) * 100}%` } as CSSProperties}
                    />
                  </span>,
                  r.who,
                ],
              }))}
            />
          </Card>
        </>
      )}
    </>
  );
}

/** The primary button of a page, drawn at the right of the title line. */
export function primaryOf(p: P): ReactNode {
  if (p.screen === 'machines')
    return (
      <GoLink
        item={p.data.machinesList.primary}
        href={p.href}
        kind="primary"
        arrow={false}
      />
    );
  if (p.screen === 'suggestions')
    return <Btn kind="primary">{p.data.suggestions.primary}</Btn>;
  if (p.screen === 'machine') return <Btn kind="plain">{p.data.machinePage.stop}</Btn>;
  return null;
}
