// Overview, Setup > Machines and the one machine page of the Pixel layout (design/pixel.md, sections 3.1 to 3.3).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Block, Machine, Tile, Timeline, TimelineSpan } from '../../data.ts';
import { StepBoard } from '../../parts/index.ts';
import { useMedia } from '../../parts/live.tsx';
import type { LayoutProps, RunnerNode } from '../../screens.ts';
import {
  BlockMeter,
  Bot,
  DataTable,
  Frame,
  PageLinkItem,
  Panel,
  Pinned,
  PixelText,
  Plate,
  ScoreTile,
  Sprite,
  StateCell,
  Tick,
  machineLook,
  toneLook,
} from './kit.tsx';
import { Bays, baysOf } from './yard.tsx';

export const runnersOf = (p: LayoutProps): RunnerNode[] =>
  p.data.graph.nodes.filter((n): n is RunnerNode => n.kind === 'runner');

export const machineWord = (p: LayoutProps, m: Machine): string =>
  `${p.ui.machineState[m.state]}${m.overBudget ? ` · ${p.ui.overBudget}` : ''}`;

/** The score row: count tiles and savings tiles, six across on a wide screen. */
export function ScoreRow({
  tiles,
  href,
}: {
  tiles: readonly Tile[];
  href: LayoutProps['href'];
}) {
  return (
    <div className="px-scores">
      {tiles.map((t) => (
        <ScoreTile
          key={t.id}
          label={t.label}
          value={t.value}
          unit={t.unit}
          note={t.note}
          tone={t.tone}
          link={t.link}
          href={href}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- the yard

/** One machine of the yard: sprite, name, state, meters, bays. */
export function YardRow({
  p,
  machine,
  live,
  name,
  link,
  meters,
  why,
  slots,
}: {
  p: LayoutProps;
  machine: Machine;
  live: boolean;
  name: React.ReactNode;
  link?: React.ReactNode;
  meters?: React.ReactNode;
  why?: string | null;
  slots?: string;
}) {
  const look = machineLook(machine);
  const bays = baysOf(machine, p.data.jobs, p.ui, runnersOf(p), live);
  return (
    <li className="px-yard__row" data-role={look.role}>
      <span className="px-yard__sprite">
        <Sprite
          name={machine.state === 'offline' ? 'machine-off' : 'machine'}
          size={32}
        />
      </span>
      <span className="px-yard__name">{name}</span>
      <span className="px-yard__state">
        <StateCell look={look} word={machineWord(p, machine)} tint={machine.overBudget} />
      </span>
      {meters ? <span className="px-yard__meters">{meters}</span> : null}
      {slots ? <span className="px-yard__slots">{slots}</span> : null}
      <Bays
        machine={machine}
        bays={bays}
        ui={p.ui}
        runnerHref={live ? (id) => `${p.href('runner')}?runner=${id}` : undefined}
      />
      {why ? (
        <span className="px-yard__why" data-role={look.role}>
          <span aria-hidden="true">{look.glyph} </span>
          {why}
        </span>
      ) : null}
      {link ? <span className="px-yard__link">{link}</span> : null}
    </li>
  );
}

// ---------------------------------------------------------------------------------------------- the timeline

const SPAN_ROLE: Record<TimelineSpan['state'], string> = {
  running: 'ok',
  waiting_runner: 'waiting',
  waiting_room: 'waiting',
  reserved: 'waiting',
  forecast: 'info',
  no_runner_fits: 'problem',
  timer_ran_out: 'problem',
  done: 'muted',
  failed: 'problem',
};

function JobsOverTime({ t, cli }: { t: Timeline; cli: string | null }) {
  const view = 180;
  const [from, setFrom] = useState(90);
  const [table, setTable] = useState(false);
  const at = (m: number) => `${(((m - from) / view) * 100).toFixed(3)}%`;
  const len = (a: number, b: number) =>
    `${((Math.max(b - a, 2) / view) * 100).toFixed(3)}%`;
  const ticks = t.ticks.filter((x) => x.minute >= from && x.minute <= from + view);
  return (
    <Panel
      id="px-timeline"
      title={t.section.title}
      cli={cli}
      actions={
        <>
          <Plate
            small
            label={t.scroll.left}
            disabled={from <= 0}
            onClick={() => setFrom((f) => Math.max(0, f - 60))}
          >
            <span aria-hidden="true">◂</span>
          </Plate>
          <Plate
            small
            label={t.scroll.right}
            disabled={from >= t.windowMinutes - view}
            onClick={() => setFrom((f) => Math.min(t.windowMinutes - view, f + 60))}
          >
            <span aria-hidden="true">▸</span>
          </Plate>
          <Plate
            small
            pressed={table}
            controls="px-timeline-table"
            onClick={() => setTable((o) => !o)}
          >
            {t.showAsTable}
          </Plate>
        </>
      }
    >
      <div className="px-tl" role="img" aria-label={t.label}>
        <div className="px-tl__axis">
          <span className="px-tl__label" />
          <span className="px-tl__track px-tl__track--axis">
            {ticks.map((x) => (
              <span
                key={x.minute}
                data-edge={
                  (x.minute - from) / view < 0.04
                    ? 'start'
                    : (x.minute - from) / view > 0.96
                      ? 'end'
                      : undefined
                }
                style={{ left: at(x.minute) } as never}
              >
                {x.label}
              </span>
            ))}
            {t.nowMinute >= from && t.nowMinute <= from + view ? (
              <span className="px-tl__now" style={{ left: at(t.nowMinute) } as never}>
                {t.nowLabel}
              </span>
            ) : null}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="px-tl__machine">
            <span className="px-tl__name">{m.name}</span>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="px-tl__row">
                <span className="px-tl__label">{slot.label}</span>
                <span className="px-tl__track">
                  {slot.spans.map((s) => {
                    const end =
                      s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
                    return (
                      <i
                        key={s.id}
                        className="px-tl__bar"
                        data-role={SPAN_ROLE[s.state]}
                        data-kind={s.kind}
                        title={`${s.glyph} ${s.label}`}
                        style={{ left: at(s.start), width: len(s.start, end) } as never}
                      />
                    );
                  })}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="px-legend">
        <span className="px-muted">{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} className="px-legend__item" data-role={SPAN_ROLE[l.state]}>
            <i aria-hidden="true" />
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="px-hint">{t.hint}</p>
      {table ? (
        <div id="px-timeline-table">
          <DataTable
            caption={t.label}
            columns={t.columns}
            rows={t.rows.map((r) => ({
              key: r.id,
              cells: [r.slot, r.job, r.state, r.start, r.end],
            }))}
          />
        </div>
      ) : null}
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview(p: LayoutProps) {
  const { data, ui, href } = p;
  const o = data.overview;
  const cli = ui.shell.cli;
  void cli;
  const needs = data.needsYou;
  const byId = new Map(data.machines.map((m) => [m.id, m]));
  return (
    <>
      <Panel
        id="px-needs"
        title={ui.shell.needsYou}
        count={needs.length}
        edge={needs.length > 0 ? 'waiting' : undefined}
        lead={<Bot pose={needs.length > 0 ? 'problem' : 'done'} size={32} />}
      >
        {needs.length === 0 ? (
          <p className="px-empty">{ui.empty.needsYou}</p>
        ) : (
          <ul className="px-needs">
            {needs.map((n) => (
              <li key={n.id}>
                <span>{n.text}</span>
                <Plate small to={href(n.screen)}>
                  {n.action}
                </Plate>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <ScoreRow tiles={[...o.countTiles, ...o.savingsTiles]} href={href} />
      <Panel
        id="px-machines"
        title={o.machines.title}
        count={o.machines.count}
        cli={o.machines.cli}
      >
        {o.machines.cards.length === 0 ? (
          <p className="px-empty">
            <Bot pose="idle" size={32} /> {o.machines.empty}{' '}
            <PageLinkItem item={o.machines.addLink} href={href} />
          </p>
        ) : (
          <ul className="px-yard">
            {o.machines.cards.map((c) => {
              const m = byId.get(c.machineId);
              if (!m) return null;
              return (
                <YardRow
                  key={c.machineId}
                  p={p}
                  machine={m}
                  live
                  name={<strong>{c.title}</strong>}
                  meters={
                    <>
                      <BlockMeter
                        meter={c.cpu}
                        budget={m.loadBudget}
                        over={m.overBudget}
                      />
                      <BlockMeter meter={c.memory} budget={m.memoryBudget} />
                    </>
                  }
                  link={<PageLinkItem item={c.link} href={href} />}
                />
              );
            })}
          </ul>
        )}
      </Panel>
      <Frame>
        <StepBoard env={p} scope="overview" id="px-board-overview" />
      </Frame>
      <div className="px-pair">
        <Panel
          id="px-next"
          title={o.nextToStart.title}
          count={o.nextToStart.rows.length}
          cli={o.nextToStart.cli}
          className="px-pair__a"
        >
          {o.nextToStart.rows.length === 0 ? (
            <p className="px-empty">{o.nextToStart.empty}</p>
          ) : (
            <ol className="px-next">
              {o.nextToStart.rows.map((r, i) => (
                <li key={r.id}>
                  <span className="px-next__place">
                    <Sprite name="crate" size={24} />
                    <PixelText text={String(i + 1)} scale={2} />
                  </span>
                  <code>{r.job}</code>
                  <StateCell look={toneLook(r.tone)} word={r.status} chip />
                  <span className="px-muted">{r.when}</span>
                </li>
              ))}
            </ol>
          )}
          <p>
            <PageLinkItem item={o.nextToStart.link} href={href} />
          </p>
        </Panel>
        <Panel
          id="px-best"
          title={o.bestNext.title}
          cli={o.bestNext.cli}
          className="px-pair__b"
        >
          <p className="px-big">{o.bestNext.line}</p>
          <p className="px-ok">{o.bestNext.saves}</p>
          <p>
            <PageLinkItem item={o.bestNext.link} href={href} />
          </p>
        </Panel>
      </div>
      <Panel id="px-routing" title={o.routing.title} cli={o.routing.cli}>
        {o.routing.labels.length === 0 ? (
          <p className="px-empty">{o.routing.empty}</p>
        ) : (
          <ul className="px-labels">
            {o.routing.labels.map((l) => {
              const loose = !data.runners.some((r) => r.labels.includes(l));
              return (
                <li key={l} data-role={loose ? 'waiting' : undefined}>
                  {loose ? (
                    <span aria-hidden="true">◷</span>
                  ) : (
                    <Sprite name="tag" size={16} />
                  )}
                  <code>{l}</code>
                  {loose ? <span className="px-muted">{ui.graph.looseLabel}</span> : null}
                </li>
              );
            })}
          </ul>
        )}
        <p>
          <PageLinkItem item={o.routing.link} href={href} />
        </p>
      </Panel>
      <JobsOverTime t={o.timeline} cli={o.timeline.section.cli} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

export function Machines(p: LayoutProps) {
  const { data, href } = p;
  const m = data.machinesList;
  const byId = new Map(data.machines.map((x) => [x.id, x]));
  const [q, setQ] = useState('');
  const [chip, setChip] = useState<string | null>(null);
  const rows = m.rows.filter((r) => {
    const mach = byId.get(r.id);
    const okChip =
      chip === null ||
      (chip === 'online' && (mach?.state === 'online' || mach?.state === 'busy')) ||
      (chip === 'drained' && mach?.state === 'drained') ||
      (chip === 'finishing' && false);
    return okChip && r.name.toLowerCase().includes(q.trim().toLowerCase());
  });
  const phone = usePhoneLocal();
  return (
    <>
      <Panel
        id="px-machines-list"
        title={m.section.title}
        count={m.section.count}
        cli={m.section.cli}
      >
        <div className="px-tools">
          <label className="px-input px-cut">
            <span className="px-sr">{m.search}</span>
            <span aria-hidden="true">/ </span>
            <input
              type="search"
              placeholder={m.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <div role="group" aria-label={m.chips.label} className="px-chips">
            {m.chips.chips.map((c) => (
              <Plate
                key={c.id}
                small
                pressed={chip === c.id}
                onClick={() => setChip((o) => (o === c.id ? null : c.id))}
              >
                {c.label}
                {c.count === null ? '' : ` ${c.count}`}
              </Plate>
            ))}
          </div>
        </div>
        <p className="px-muted">{m.countText}</p>
        {rows.length === 0 ? (
          <p className="px-empty">
            <Bot pose="idle" size={32} /> {m.empty}
          </p>
        ) : (
          <DataTable
            caption={m.caption}
            columns={m.columns}
            rows={rows.map((r) => {
              const mach = byId.get(r.id);
              const look = mach ? machineLook(mach) : null;
              return {
                key: r.id,
                cells: [
                  <span key="n" className="px-namecell">
                    <Sprite
                      name={mach?.state === 'offline' ? 'machine-off' : 'machine'}
                      size={16}
                    />
                    <Link to={href('machine')}>{r.name}</Link>
                  </span>,
                  r.system,
                  r.poolCpu.percent === null ? (
                    <span key="p" className="px-waiting">
                      <span aria-hidden="true">◷ </span>
                      {r.poolCpu.text}
                    </span>
                  ) : (
                    <span key="p" className="px-poolcell">
                      <BlockMeter meter={r.poolCpu} />
                      <BlockMeter meter={r.poolMemory} />
                    </span>
                  ),
                  r.budget,
                  look ? (
                    <StateCell
                      key="s"
                      look={look}
                      word={mach ? machineWord(p, mach) : r.state}
                    />
                  ) : (
                    r.state
                  ),
                  <PageLinkItem key="a" item={r.action} href={href} />,
                ],
              };
            })}
          />
        )}
        {phone ? null : (
          <div className="px-actionrow">
            <Plate primary to={m.primary.screen ? href(m.primary.screen) : null}>
              {m.primary.label}
            </Plate>
          </div>
        )}
      </Panel>
      {phone ? (
        <Pinned>
          <div className="px-pinbar">
            <Plate primary to={m.primary.screen ? href(m.primary.screen) : null}>
              {m.primary.label}
            </Plate>
          </div>
        </Pinned>
      ) : null}
    </>
  );
}

function usePhoneLocal(): boolean {
  return useMedia('(max-width: 719px)');
}

// ---------------------------------------------------------------------------------------------- one machine

type Vals = Record<string, string | boolean>;

function BlockView({
  b,
  k,
  vals,
  set,
  p,
  isSlots,
}: {
  b: Block;
  k: string;
  vals: Vals;
  set: (key: string, v: string | boolean) => void;
  p: LayoutProps;
  /** The Job slots field: its slots are drawn as empty bays under it. */
  isSlots: boolean;
}) {
  const [all, setAll] = useState(false);
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="px-facts">
          {b.rows.map(([a, v]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'px-muted px-para' : 'px-para'}>{b.text}</p>;
    case 'tiles':
      return (
        <ul className="px-mini">
          {b.tiles.map((t) => (
            <li key={t.id} data-role={toneLook(t.tone).role}>
              <span className="px-tile__label">{t.label}</span>
              <span className="px-mini__value">
                <PixelText text={t.value} scale={3} />
                {t.unit ? <span className="px-tile__unit">{t.unit}</span> : null}
              </span>
              {t.note ? <span className="px-muted">{t.note}</span> : null}
            </li>
          ))}
        </ul>
      );
    case 'table': {
      const shown = all ? b.rows : b.rows.slice(0, 10);
      return (
        <>
          <DataTable
            caption={b.caption}
            columns={b.columns}
            rows={shown.map((r, i) => ({ key: `${k}-${i}`, cells: [...r] }))}
          />
          {b.rows.length > 10 && !all ? (
            <p>
              <Plate small onClick={() => setAll(true)}>
                {p.ui.actions.seeAll} {b.rows.length}
              </Plate>
            </p>
          ) : null}
        </>
      );
    }
    case 'choice': {
      const chosen =
        (vals[k] as string | undefined) ?? b.options.find((o) => o.selected)?.label;
      return (
        <div role="group" aria-label={b.label} className="px-choice">
          <span className="px-tile__label">{b.label}</span>
          <div className="px-chips">
            {b.options.map((o) => (
              <Plate
                key={o.label}
                small
                pressed={chosen === o.label}
                onClick={() => set(k, o.label)}
              >
                {o.label}
              </Plate>
            ))}
          </div>
          {b.options.find((o) => o.label === chosen)?.help ? (
            <p className="px-muted">{b.options.find((o) => o.label === chosen)!.help}</p>
          ) : null}
        </div>
      );
    }
    case 'field': {
      const id = `px-f-${k}`;
      return (
        <div className="px-field">
          <label htmlFor={id}>{b.label}</label>
          <span className="px-input px-cut">
            <input
              id={id}
              type="text"
              inputMode="decimal"
              value={(vals[k] as string | undefined) ?? b.value}
              onChange={(e) => set(k, e.target.value)}
              size={6}
            />
          </span>
          {b.unit ? <span className="px-muted">{b.unit}</span> : null}
          {b.help ? <p className="px-muted px-field__help">{b.help}</p> : null}
          {isSlots ? (
            <span
              className="px-bays px-bays--setup"
              role="img"
              aria-label={`${p.ui.graph.nodeKind.slot}: ${Number((vals[k] as string | undefined) ?? b.value) || 0}`}
            >
              {Array.from(
                {
                  length: Math.min(
                    12,
                    Number((vals[k] as string | undefined) ?? b.value) || 0,
                  ),
                },
                (_, i) => (
                  <Sprite key={i} name="slot-free" size={24} />
                ),
              )}
            </span>
          ) : null}
        </div>
      );
    }
    case 'switch': {
      const on = (vals[k] as boolean | undefined) ?? b.on;
      return (
        <div className="px-switch" role="group" aria-label={b.label}>
          <span className="px-tile__label">{b.label}</span>
          <div className="px-chips">
            <Plate small pressed={on} onClick={() => set(k, true)}>
              {p.ui.poolOn}
            </Plate>
            <Plate small pressed={!on} onClick={() => set(k, false)}>
              {p.ui.poolOff}
            </Plate>
          </div>
          <p className="px-muted">{b.text}</p>
        </div>
      );
    }
    case 'check':
      return (
        <Tick
          id={`px-c-${k}`}
          checked={(vals[k] as boolean | undefined) ?? b.checked}
          onChange={(v) => set(k, v)}
          label={
            <>
              {b.label}
              {b.help ? <span className="px-muted"> {b.help}</span> : null}
            </>
          }
        />
      );
    case 'button':
      return (
        <p>
          <Plate danger={b.danger}>{b.label}</Plate>
        </p>
      );
  }
}

export function MachineScreen(p: LayoutProps) {
  const { data, ui } = p;
  const mp = data.machinePage;
  const machine = data.machines.find((m) => m.id === mp.machineId) ?? data.machines[0]!;
  const look = machineLook(machine);
  const wide = useMedia('(min-width: 1024px)');
  const [vals, setVals] = useState<Vals>({});
  const [dirty, setDirty] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({
    [mp.sections[0]!.id]: true,
  });
  const [current, setCurrent] = useState(mp.sections[0]!.id);
  const set = (key: string, v: string | boolean) => {
    setVals((o) => ({ ...o, [key]: v }));
    setDirty(true);
  };
  useEffect(() => {
    if (!wide || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (es) => {
        const hit = es
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setCurrent(hit.target.getAttribute('data-sec') ?? current);
      },
      { rootMargin: '-120px 0px -60% 0px' },
    );
    document.querySelectorAll('[data-sec]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [wide, current]);
  const cut = useMemo(() => mp.sections, [mp.sections]);
  return (
    <>
      <div className="px-machinehead">
        <Sprite
          name={machine.state === 'offline' ? 'machine-off' : 'machine'}
          size={64}
        />
        <div>
          <h1 className="px-title">
            <PixelText text={machine.name} scale={4} />
          </h1>
          <StateCell look={look} word={machineWord(p, machine)} size={24} />
          <p className="px-lead">{mp.hint}</p>
        </div>
        <Plate>{mp.stop}</Plate>
      </div>
      <div className="px-machinebody">
        <nav className="px-index" aria-label={ui.blueprint.index}>
          <ul>
            {cut.map((s) => (
              <li key={s.id}>
                <a
                  className="px-plate px-cut"
                  href={`#px-sec-${s.id}`}
                  data-pressed={current === s.id ? 'true' : undefined}
                  aria-current={current === s.id ? 'location' : undefined}
                  onClick={() => {
                    setCurrent(s.id);
                    setOpen((o) => ({ ...o, [s.id]: true }));
                  }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="px-sections">
          {cut.map((s) => {
            const isOpen = wide || open[s.id];
            const first = s.blocks[0]?.kind === 'facts' ? s.blocks[0].rows[0] : null;
            return (
              <section
                key={s.id}
                id={`px-sec-${s.id}`}
                data-sec={s.id}
                className="px-panel px-cut"
                data-edge={s.id === 'remove' ? 'problem' : undefined}
                aria-labelledby={`px-sec-h-${s.id}`}
                data-open={isOpen ? 'true' : 'false'}
              >
                <header className="px-panel__head">
                  <h2 id={`px-sec-h-${s.id}`} className="px-panel__title">
                    {wide ? null : (
                      <button
                        type="button"
                        className="px-fold"
                        aria-expanded={!!isOpen}
                        aria-controls={`px-sec-body-${s.id}`}
                        onClick={() => setOpen((o) => ({ ...o, [s.id]: !o[s.id] }))}
                      >
                        <span aria-hidden="true">{isOpen ? '▾ ' : '▸ '}</span>
                        <PixelText text={s.title} scale={2} />
                      </button>
                    )}
                    {wide ? <PixelText text={s.title} scale={2} /> : null}
                  </h2>
                  {!isOpen && first ? (
                    <span className="px-muted">
                      {first[0]}: {first[1]}
                    </span>
                  ) : null}
                </header>
                {isOpen ? (
                  <div className="px-panel__body px-blocks" id={`px-sec-body-${s.id}`}>
                    {s.blocks.map((b, i) => (
                      <BlockView
                        key={`${s.id}-${i}`}
                        b={b}
                        k={`${s.id}-${i}`}
                        vals={vals}
                        set={set}
                        p={p}
                        isSlots={s.id === 'budget' && b.kind === 'field' && i === 2}
                      />
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
      {dirty ? (
        <Pinned>
          <div className="px-savebar px-cut" role="status">
            <span>{mp.saveBar.unsaved}</span>
            <Plate
              small
              onClick={() => {
                setVals({});
                setDirty(false);
              }}
            >
              {mp.saveBar.cancel}
            </Plate>
            <Plate small primary onClick={() => setDirty(false)}>
              {mp.saveBar.save}
            </Plate>
          </div>
        </Pinned>
      ) : null}
    </>
  );
}
