// Overview, Setup > Machines, one machine, Setup > Pool setup and Analytics > Suggestions as slips on the roll.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Block, Machine, Timeline } from '../../data.ts';
import { StepBoard } from '../../parts/index.ts';
import {
  Cols,
  Letterhead,
  Live,
  NeedsStamp,
  NoteStamp,
  ProblemStamp,
  envOf,
} from './common.tsx';
import {
  Blocks,
  Btn,
  Empty,
  Grid,
  Item,
  Items,
  KIND_OF_TONE,
  MACHINE_GLYPH,
  MACHINE_KIND,
  PageLink,
  Rule,
  Slip,
  Slots,
  Stamp,
  State,
  Tabs,
  Total,
  Wide,
  useLedger,
} from './paper.tsx';
import { Tape } from './Tape.tsx';

// ---------------------------------------------------------------------------------------------- shared pieces

/** One machine as an item: state word at the right, a load meter against its budget mark, the slots as cells. */
function MachineItem({ m, to }: { m: Machine; to: string }) {
  const { props } = useLedger();
  const { ui } = props;
  const of = ui.shell.of;
  return (
    <Item
      name={m.name}
      to={to}
      dim={m.state === 'offline'}
      value={
        <State kind={MACHINE_KIND[m.state]} glyph={MACHINE_GLYPH[m.state]}>
          {ui.machineState[m.state]}
        </State>
      }
      detail={
        m.state === 'offline' ? null : (
          <>
            <span className="lg-line">
              <Blocks
                percent={m.load}
                mark={m.loadBudget}
                cells={10}
                over={m.overBudget}
              />{' '}
              {m.load}% {of} {m.loadBudget}%
            </span>
            <span className="lg-line">
              <Slots used={m.slotsUsed} total={m.slotsTotal} /> {m.slotsUsed} {of}{' '}
              {m.slotsTotal}
            </span>
            {m.overBudget ? (
              <span className="lg-line" data-kind="problem">
                <span aria-hidden="true">✗</span> {ui.overBudget}
              </span>
            ) : null}
          </>
        )
      }
    />
  );
}

/** The slot chart as text: one row per slot, `▓` a job, `░` a forecast, `·` nothing, `│` now. */
function TimelineText({ t }: { t: Timeline }) {
  const { props } = useLedger();
  const [all, setAll] = useState(false);
  const [table, setTable] = useState(false);
  const [cells, setCells] = useState(36);
  const box = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLElement>(null);
  // The strip fills the card: as many text cells as fit beside the slot label, never fewer than 36.
  useEffect(() => {
    const el = box.current;
    const pr = probe.current;
    if (!el || !pr || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const cw = pr.getBoundingClientRect().width / 10;
      const lab = el.querySelector<HTMLElement>('.lg-chart__label');
      const label = (lab?.offsetWidth ?? 0) + 8;
      if (cw > 0)
        setCells(Math.max(36, Math.min(200, Math.floor((el.clientWidth - label) / cw))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const per = t.windowMinutes / cells;
  const row = (
    spans: readonly Timeline['machines'][number]['waiting']['spans'][number][],
  ) => {
    const out: string[] = Array.from({ length: cells }, () => '·');
    for (const s of spans) {
      const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
      for (
        let c = Math.floor(s.start / per);
        c <= Math.min(cells - 1, Math.floor(end / per));
        c += 1
      )
        out[c] = s.kind === 'forecast' ? '░' : '▓';
    }
    const now = Math.min(cells - 1, Math.floor(t.nowMinute / per));
    out[now] = out[now] === '·' ? '│' : out[now]!;
    return out.join('');
  };
  const machines = all ? t.machines : t.machines.slice(0, 2);
  return (
    <div className="lg-chart" ref={box}>
      <code ref={probe} className="lg-chart__probe" aria-hidden="true">
        0000000000
      </code>
      <p className="lg-chart__ticks" aria-hidden="true" style={{ width: `${cells}ch` }}>
        {t.ticks.map((x) => (
          <span key={x.minute} style={{ left: `${(x.minute / t.windowMinutes) * 100}%` }}>
            {x.label}
          </span>
        ))}
      </p>
      <div role="img" aria-label={t.label}>
        {machines.map((m) => (
          <div key={m.machineId} className="lg-chart__m">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <p key={slot.id} className="lg-chart__row">
                <span className="lg-chart__label">{slot.label}</span>
                <code>{row(slot.spans)}</code>
              </p>
            ))}
          </div>
        ))}
      </div>
      <p className="lg-chart__legend">
        {t.legend.map((l) => (
          <span key={l.state}>
            {l.glyph} {l.word}{' '}
          </span>
        ))}
      </p>
      <p className="lg-wide__foot">
        {t.machines.length > 2 ? (
          <button type="button" className="lg-linkbtn" onClick={() => setAll((x) => !x)}>
            {props.ui.actions.seeAll}
          </button>
        ) : null}
        <button type="button" className="lg-linkbtn" onClick={() => setTable((x) => !x)}>
          {t.showAsTable}
        </button>
      </p>
      {table ? (
        <Grid
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => ({ cells: [r.slot, r.job, r.state, r.start, r.end] }))}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview() {
  const { props } = useLedger();
  const { data, ui, href } = props;
  const o = data.overview;
  const needs = data.needsYou;
  const sum = data.summary;
  const problem = data.machines.some((m) => m.overBudget);
  const minutes = o.savingsTiles.find((t) => t.id === 'minutes');
  const money = o.savingsTiles.find((t) => t.id === 'money');
  const pool = [...o.countTiles, ...(minutes ? [minutes] : [])];
  const first = o.machines.cards[0];
  return (
    <Live>
      <Cols>
        <Letterhead />
        <Tape />
        <Slip
          id="lg-ov-needs"
          title={ui.sections.needsYou}
          count={needs.length}
          stamp={needs.length > 0 ? <NeedsStamp /> : null}
        >
          {needs.length === 0 ? (
            <Empty>{ui.empty.needsYou}</Empty>
          ) : (
            <ul className="lg-items">
              {needs.map((n) => (
                <li key={n.id} className="lg-item lg-item--text">
                  <p>{n.text}</p>
                  <Btn to={href(n.screen)}>{n.action}</Btn>
                </li>
              ))}
            </ul>
          )}
        </Slip>
        <Slip id="lg-ov-pool" title={ui.sections.pool}>
          <Items>
            {pool.map((t) => (
              <Item
                key={t.id}
                name={t.label}
                to={t.link?.screen ? href(t.link.screen) : null}
                value={`${t.value}${t.unit ? ` ${t.unit}` : ''}`}
              />
            ))}
          </Items>
          {money ? (
            <>
              <Total
                label={money.label}
                value={`${money.value}${money.unit ? ` ${money.unit}` : ''}`}
                big
              />
              {money.note ? <p className="lg-detail">{money.note}</p> : null}
              {money.link ? (
                <p>
                  <PageLink item={money.link} href={href} />
                </p>
              ) : null}
            </>
          ) : null}
        </Slip>
        <Slip
          id="lg-ov-best"
          title={o.bestNext.title}
          count={o.bestNext.count}
          cli={o.bestNext.cli}
        >
          <p>
            <strong>{o.bestNext.line}</strong>
          </p>
          <p className="lg-detail">{o.bestNext.saves}</p>
          <p>
            <PageLink item={o.bestNext.link} href={href} />
          </p>
        </Slip>
        <Slip
          id="lg-ov-machines"
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
          stamp={problem ? <ProblemStamp /> : null}
        >
          {o.machines.cards.length === 0 ? (
            <Empty>{o.machines.empty}</Empty>
          ) : (
            <Items>
              {o.machines.cards.map((c) => {
                const m = data.machines.find((x) => x.id === c.machineId);
                return m ? <MachineItem key={m.id} m={m} to={href('pool')} /> : null;
              })}
            </Items>
          )}
          <Total
            label={ui.tiles.machinesOnline}
            value={`${sum.machinesOnline} ${ui.shell.of} ${sum.machinesTotal}`}
          />
          <p>
            <PageLink item={first ? first.link : o.machines.addLink} href={href} />
          </p>
        </Slip>
        <Slip
          id="lg-ov-next"
          title={o.nextToStart.title}
          count={o.nextToStart.count}
          cli={o.nextToStart.cli}
        >
          {o.nextToStart.rows.length === 0 ? (
            <Empty>{o.nextToStart.empty}</Empty>
          ) : (
            <Items>
              {o.nextToStart.rows.map((r) => (
                <Item
                  key={r.id}
                  name={r.job}
                  value={r.when}
                  detail={
                    <span className="lg-line">
                      <State
                        kind={KIND_OF_TONE[r.tone]}
                        glyph={r.tone === 'warn' ? '◷' : '●'}
                      >
                        {r.status}
                      </State>
                    </span>
                  }
                />
              ))}
            </Items>
          )}
          <p>
            <PageLink item={o.nextToStart.link} href={href} />
          </p>
        </Slip>
        <Slip
          id="lg-ov-routing"
          title={o.routing.title}
          count={o.routing.count}
          cli={o.routing.cli}
        >
          {o.routing.labels.length === 0 ? (
            <Empty>{o.routing.empty}</Empty>
          ) : (
            <ul className="lg-tags">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLink item={o.routing.link} href={href} />
          </p>
        </Slip>
      </Cols>
      <Wide id="lg-ov-board">
        <StepBoard env={envOf(props)} scope="overview" id="lg-board-overview" />
      </Wide>
      <Wide id="lg-ov-time" title={o.timeline.section.title} cli={o.timeline.section.cli}>
        <TimelineText t={o.timeline} />
      </Wide>
    </Live>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

export function Machines() {
  const { props } = useLedger();
  const { data, ui, href } = props;
  const m = data.machinesList;
  const [chip, setChip] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const words = ui.machineState;
  const keep = (state: string) =>
    chip === null ||
    (chip === 'active' && (state === words.busy || state === words.online)) ||
    (chip === 'drained' && state === words.drained);
  const rows = m.rows.filter(
    (r) => keep(r.state) && r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const kindOf = (state: string) => {
    const k = (Object.keys(words) as (keyof typeof words)[]).find(
      (x) => words[x] === state,
    );
    return k ?? 'busy';
  };
  return (
    <>
      <Cols>
        <Letterhead />
        <Slip
          id="lg-mc-filter"
          title={m.section.title}
          count={m.section.count}
          cli={m.section.cli}
        >
          <p>
            <label className="lg-field">
              <span className="lg-sr">{m.search}</span>
              <input
                type="search"
                className="lg-input"
                placeholder={m.search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </p>
          <Tabs
            label={m.chips.label}
            tabs={m.chips.chips}
            value={chip}
            onPick={(id) => setChip((c) => (c === id ? null : id))}
          />
          <Total label={m.section.title} value={m.countText} />
          <p>
            <PageLink item={m.primary} href={href} />
          </p>
        </Slip>
      </Cols>
      <Wide id="lg-mc-list" title={m.section.title} count={rows.length}>
        {rows.length === 0 ? (
          <Empty>{m.empty}</Empty>
        ) : (
          <Grid
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => rows[i]!.id}
            rows={rows.map((r) => {
              const k = kindOf(r.state) as keyof typeof words;
              const word =
                k === 'offline' ? (
                  <Stamp kind="problem" glyph={MACHINE_GLYPH[k]} small>
                    {r.state}
                  </Stamp>
                ) : (
                  <State kind={MACHINE_KIND[k]} glyph={MACHINE_GLYPH[k]}>
                    {r.state}
                  </State>
                );
              return {
                cells: [
                  <Link key="n" className="lg-link" to={href('machine')}>
                    {r.name}
                  </Link>,
                  r.system,
                  <span key="p" className="lg-pool">
                    <Blocks percent={r.poolCpu.percent} />{' '}
                    {r.poolCpu.percent === null ? r.poolCpu.text : r.pool}
                  </span>,
                  r.budget,
                  word,
                  <Btn key="a" to={r.action.screen ? href(r.action.screen) : null}>
                    {r.action.label}
                  </Btn>,
                ],
              };
            })}
          />
        )}
        <Total value={m.countText} />
      </Wide>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b, id }: { b: Block; id: string }) {
  const { props } = useLedger();
  const { ui } = props;
  const [all, setAll] = useState(false);
  switch (b.kind) {
    case 'facts':
      return (
        <Items>
          {b.rows.map(([k, v]) => (
            <Item key={k} name={k} value={v} strong={false} />
          ))}
        </Items>
      );
    case 'text':
      return <p className={b.muted ? 'lg-detail' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <Items>
          {b.tiles.map((t) => (
            <Item
              key={t.id}
              name={t.label}
              value={`${t.value}${t.unit ? ` ${t.unit}` : ''}`}
              detail={t.note}
            />
          ))}
        </Items>
      );
    case 'table': {
      const rows = all ? b.rows : b.rows.slice(0, 8);
      return (
        <>
          <Grid
            stack
            caption={b.caption}
            columns={b.columns}
            rowKey={(i) => `${id}-${i}`}
            rows={rows.map((r) => ({ cells: [...r] }))}
          />
          {b.rows.length > 8 ? (
            <p className="lg-wide__foot">
              <button
                type="button"
                className="lg-linkbtn"
                onClick={() => setAll((x) => !x)}
              >
                {ui.actions.seeAll}
              </button>
            </p>
          ) : null}
        </>
      );
    }
    case 'choice':
      return (
        <fieldset className="lg-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="lg-check">
              <input type="radio" name={`${id}-${b.label}`} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="lg-detail"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="lg-field lg-field--row">
          <span>{b.label}</span>
          <input
            type="text"
            className="lg-input lg-input--short"
            defaultValue={b.value}
          />
          {b.unit ? <span>{b.unit}</span> : null}
          {b.help ? <small className="lg-detail">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="lg-check">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label} <small className="lg-detail">{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="lg-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="lg-detail"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <Btn danger={b.danger}>{b.label}</Btn>
        </p>
      );
  }
}

export function MachineScreen() {
  const { props } = useLedger();
  const { data, ui, href } = props;
  const m = data.machinePage;
  const machine = data.machines.find((x) => x.id === m.machineId);
  const notes = data.findings.filter((f) => f.scope === m.machineId);
  const mark = (sid: string): { glyph: string; word: string | null } => {
    if (sid.includes('budget') && machine?.overBudget)
      return { glyph: '✗', word: ui.overBudget };
    if (sid === 'disk' && notes.some((f) => f.severity === 'note'))
      return { glyph: '●', word: ui.severity.note };
    return { glyph: '✓', word: null };
  };
  const jump = (sid: string) =>
    document.getElementById(`lg-mp-${sid}`)?.scrollIntoView({ block: 'start' });
  return (
    <Cols>
      <Letterhead />
      <section className="lg-stub" aria-label={ui.screens.machine}>
        <Items>
          {m.sections.map((s, i) => {
            const k = mark(s.id);
            return (
              <Item
                key={s.id}
                name={`${String(i + 1).padStart(2, '0')} ${s.title}`}
                onClick={() => jump(s.id)}
                value={
                  <span
                    data-kind={k.word ? (k.glyph === '✗' ? 'problem' : 'note') : 'ok'}
                  >
                    <span aria-hidden="true">{k.glyph}</span> {k.word}
                  </span>
                }
              />
            );
          })}
        </Items>
        <p className="lg-detail">{m.hint}</p>
      </section>
      {m.sections.map((s, i) => {
        const k = mark(s.id);
        const danger = s.id === 'remove';
        return (
          <Slip
            key={s.id}
            id={`lg-mp-${s.id}`}
            n={String(i + 1).padStart(2, '0')}
            title={s.title}
            top={danger ? 'problem' : undefined}
            stamp={
              k.word ? (
                k.glyph === '✗' ? (
                  <ProblemStamp word={k.word} />
                ) : (
                  <NoteStamp />
                )
              ) : null
            }
          >
            {s.blocks.map((b, j) => (
              <BlockView key={`${s.id}-${j}`} b={b} id={`${s.id}-${j}`} />
            ))}
          </Slip>
        );
      })}
      <section className="lg-roll" aria-label={ui.screens.machine}>
        <p>
          <button type="button" className="lg-btn" disabled>
            {m.saveBar.cancel}
          </button>{' '}
          <button type="button" className="lg-btn lg-btn--primary" disabled>
            {m.saveBar.save}
          </button>
        </p>
        <p className="lg-detail">{m.saveBar.unsaved}</p>
        <p>
          <Link className="lg-link" to={href('pool')}>
            {data.nav.areas.find((a) => a.id === 'pool')?.label} {ui.shell.placeSeparator}{' '}
            {
              data.nav.areas
                .find((a) => a.id === 'pool')
                ?.sub.find((x) => x.id === 'machines')?.label
            }
          </Link>
        </p>
      </section>
    </Cols>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

export function Repositories() {
  const { props } = useLedger();
  const { data, ui, href } = props;
  const r = data.repoSetup;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const flip = (id: string) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const needs = r.groups.find((g) => g.id === 'needs-you');
  const using = r.groups.find((g) => g.id === 'using');
  const not = r.groups.find((g) => g.id === 'not-using');
  const tick = (g: NonNullable<typeof using>) => (
    <Slip
      id={`lg-rp-${g.id}`}
      title={g.section.title}
      count={g.section.count}
      cli={g.section.cli}
    >
      {g.rows.length === 0 ? (
        <Empty>{g.empty}</Empty>
      ) : (
        <ul className="lg-items">
          {g.rows.map((row) => (
            <li key={row.id} className="lg-item" data-dim={row.locked ? '' : undefined}>
              <label className="lg-check lg-item__t">
                <input
                  type="checkbox"
                  checked={ticked.has(row.id)}
                  disabled={row.locked !== null}
                  onChange={() => flip(row.id)}
                />
                <span>
                  {row.name}
                  {row.aside ? <small className="lg-detail"> {row.aside}</small> : null}
                  {row.locked ? <small className="lg-detail"> {row.locked}</small> : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <Total label={g.section.title} value={g.rows.length} />
      {g.id === 'using' ? (
        <p>
          <Btn primary>{r.actionBar.add}</Btn>
        </p>
      ) : null}
      {g.action ? (
        <p>
          <Btn disabled={ticked.size === 0}>{g.action.label}</Btn>
        </p>
      ) : null}
    </Slip>
  );
  const count = ticked.size;
  return (
    <>
      <Cols>
        <Letterhead />
        {needs && needs.rows.length > 0 ? (
          <Slip
            id="lg-rp-needs"
            title={needs.section.title}
            count={needs.section.count}
            stamp={<NeedsStamp />}
          >
            <ul className="lg-items">
              {needs.rows.map((row) => (
                <li key={row.id} className="lg-item lg-item--text">
                  <p>
                    <strong>{row.name}</strong>
                    {row.aside ? <span className="lg-detail"> {row.aside}</span> : null}
                  </p>
                  <Btn to={href('repositories')}>{ui.actions.open}</Btn>
                </li>
              ))}
            </ul>
          </Slip>
        ) : null}
        <Slip id="lg-rp-tiles" title={ui.screens.repositories}>
          <Items>
            {r.tiles.map((t) => (
              <Item
                key={t.id}
                name={t.label}
                to={t.link?.screen ? href(t.link.screen) : null}
                value={`${t.value}${t.unit ? ` ${t.unit}` : ''}`}
                detail={t.note}
              />
            ))}
          </Items>
          <Rule />
          <p className="lg-note">
            <Stamp kind="note" glyph="●" small>
              {ui.severity.note}
            </Stamp>{' '}
            {r.note.text}{' '}
            <span className="lg-link" aria-disabled="true">
              {r.note.action}
            </span>
          </p>
        </Slip>
        {using ? tick(using) : null}
        {not ? tick(not) : null}
        <Slip
          id="lg-rp-app"
          title={r.githubApp.title}
          count={r.githubApp.count}
          cli={r.githubApp.cli}
        >
          <Items>
            {r.githubApp.facts.map(([k, v]) => (
              <Item key={k} name={k} value={v} strong={false} />
            ))}
          </Items>
        </Slip>
        <Slip
          id="lg-rp-switch"
          title={r.switchPane.title}
          count={r.switchPane.count}
          cli={r.switchPane.cli}
        >
          <p>{r.switchPane.text}</p>
          <p>
            <Btn>{r.switchPane.button}</Btn>
          </p>
        </Slip>
      </Cols>
      {count > 0 ? (
        <div className="lg-strip" role="region" aria-label={r.actionBar.selected}>
          <span>
            {count} {r.actionBar.selected.replace(/^\d+\s*/, '')}
          </span>
          <Btn primary>{r.actionBar.primary}</Btn>
          <Btn>{using?.action?.label ?? ''}</Btn>
          <Btn>{not?.action?.label ?? ''}</Btn>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

export function Suggestions() {
  const { props } = useLedger();
  const { data } = props;
  const s = data.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? null);
  const [project, setProject] = useState(
    s.projects.chips.find((o) => o.current)?.id ?? null,
  );
  const rows = useMemo(
    () =>
      s.rows.filter(
        (r) => project === null || project === 'all' || r.repository === project,
      ),
    [s.rows, project],
  );
  const best = rows[0];
  const fixed = (r: (typeof rows)[number]): ReactNode => (
    <>
      <strong>{r.title}</strong>
      <span className="lg-detail">
        {r.fixLabel} {r.fix}
      </span>
    </>
  );
  return (
    <>
      <Cols>
        <Letterhead />
        <Slip id="lg-su-switch" title={s.section.title}>
          <Tabs
            label={s.views.label}
            tabs={s.views.options}
            value={view}
            onPick={setView}
          />
          <Tabs
            label={s.projects.label}
            tabs={s.projects.chips}
            value={project}
            onPick={setProject}
          />
        </Slip>
        {best ? (
          <Slip id="lg-su-best" title={`${best.rank}`} cli={s.section.cli}>
            <p>{fixed(best)}</p>
            <Items>
              <Item name={s.columns[2]?.label} value={best.sure} strong={false} />
              <Item name={s.columns[4]?.label} value={best.who} strong={false} />
            </Items>
            <Total label={s.columns[3]?.label} value={best.saves} big />
            <p>
              <Btn primary>{s.primary}</Btn>
            </p>
          </Slip>
        ) : null}
      </Cols>
      <Wide
        id="lg-su-list"
        title={s.section.title}
        count={rows.length}
        cli={s.section.cli}
      >
        {rows.length === 0 ? (
          <Empty>{s.empty}</Empty>
        ) : (
          <Grid
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => rows[i]!.id}
            rows={rows.map((r) => ({
              cells: [r.rank, fixed(r), r.sure, r.saves, r.who],
            }))}
          />
        )}
        <Total value={rows.length} />
      </Wide>
    </>
  );
}
