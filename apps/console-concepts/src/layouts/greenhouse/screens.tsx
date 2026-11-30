// Greenhouse screens: overview, the four Setup screens (the potting shed: no plants, no seeds), suggestions.
// Pool screens (pool, jobs, run, runner) are in pool.tsx. Every word comes from data.ts.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Block, Timeline, TimelineSpan } from '../../data.ts';
import { StepBoard } from '../../parts/index.ts';
import { LinkTo, MachineTag, Planter, Stakes, type P } from './common.tsx';
import {
  BlockMeter,
  Empty,
  Stake,
  Tag,
  Tray,
  glyphOfTone,
  roleOfTone,
} from './parts.tsx';
import { Jobs, PoolScreen, RunScreen, RunnerScreen } from './pool.tsx';

export { Jobs, PoolScreen, RunScreen, RunnerScreen };

// ---------------------------------------------------------------------------------------------- reading strip

export function Strip({
  tiles,
  p,
  label,
}: {
  tiles: readonly import('../../data.ts').Tile[];
  p: P;
  label: string;
}) {
  return (
    <section className="gh-tray gh-strip" aria-label={label}>
      <ul>
        {tiles.map((t) => {
          const inner = (
            <>
              <span className="gh-strip__label">{t.label}</span>
              <span className="gh-strip__value">
                {t.value}
                {t.unit ? <span className="gh-strip__unit"> {t.unit}</span> : null}
              </span>
              {t.note ? <span className="gh-strip__note">{t.note}</span> : null}
            </>
          );
          return (
            <li key={t.id} data-tone={t.tone}>
              {t.link?.screen ? (
                <Link to={p.href(t.link.screen)} title={t.link.label}>
                  {inner}
                </Link>
              ) : (
                <span>{inner}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------- jobs over time

/** The window of a timeline as 60 cells of block characters; a span is `▓`, a forecast `▒`, nothing `·`. */
const CELLS = 60;

interface Seg {
  n: number;
  state: string;
  title: string;
}

function segmentsOf(spans: readonly TimelineSpan[], t: Timeline): Seg[] {
  const per = t.windowMinutes / CELLS;
  const cells: (TimelineSpan | null)[] = Array.from({ length: CELLS }, () => null);
  for (const s of spans) {
    const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
    const a = Math.max(0, Math.floor(s.start / per));
    const b = Math.min(CELLS, Math.max(a + 1, Math.ceil(end / per)));
    for (let i = a; i < b; i += 1) cells[i] = s;
  }
  const out: Seg[] = [];
  for (const c of cells) {
    const state = c ? `${c.kind}-${c.state}` : 'none';
    const last = out[out.length - 1];
    if (last && last.state === state) last.n += 1;
    else out.push({ n: 1, state, title: c ? `${c.glyph} ${c.label}` : '' });
  }
  return out;
}

function JobsOverTime({ p }: { p: P }) {
  const t = p.data.overview.timeline;
  const [all, setAll] = useState(false);
  const [table, setTable] = useState(false);
  const shown = all ? t.machines : t.machines.slice(0, 2);
  return (
    <Tray
      id="gh-time"
      title={t.section.title}
      cli={t.section.cli}
      actions={
        <button type="button" className="gh-link" onClick={() => setTable((o) => !o)}>
          {t.showAsTable}
        </button>
      }
    >
      {table ? (
        <table className="gh-table">
          <caption className="gh-sr">{t.label}</caption>
          <thead>
            <tr>
              {t.columns.map((c) => (
                <th key={c.id} scope="col">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.slot}</td>
                <td>{r.job}</td>
                <td>{r.state}</td>
                <td>{r.start}</td>
                <td>{r.end}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="gh-time" role="img" aria-label={t.label}>
          <div className="gh-time__axis" aria-hidden="true">
            {t.ticks.map((x) => (
              <span key={x.minute}>{x.label}</span>
            ))}
            <span className="gh-time__now">{t.nowLabel}</span>
          </div>
          {shown.map((m) => (
            <div key={m.machineId} className="gh-time__machine" aria-hidden="true">
              <h3 className="gh-time__name">{m.name}</h3>
              {[...m.slots, m.waiting].map((slot) => (
                <div key={slot.id} className="gh-time__row">
                  <span className="gh-time__label">{slot.label}</span>
                  <span className="gh-time__track">
                    {segmentsOf(slot.spans, t).map((s, i) => (
                      <span
                        key={i}
                        className="gh-time__seg"
                        data-state={s.state}
                        title={s.title || undefined}
                        style={{ '--n': s.n } as React.CSSProperties}
                      >
                        {s.state === 'none' ? '·'.repeat(80) : '▓'.repeat(80)}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {t.machines.length > 2 && !table ? (
        <button type="button" className="gh-link" onClick={() => setAll((o) => !o)}>
          {all ? p.ui.actions.back : p.ui.actions.seeAll}
        </button>
      ) : null}
      <p className="gh-small gh-quiet">
        {t.legendTitle}: {t.legend.map((l) => `${l.glyph} ${l.word}`).join('   ')}
      </p>
    </Tray>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview(p: P) {
  const { data, ui } = p;
  const o = data.overview;
  const looseLabels = new Set(
    data.graph.nodes
      .filter((n) => n.kind === 'label' && n.carriedBy === 0)
      .map((n) => n.name),
  );
  return (
    <div className="gh-overview">
      <Stakes p={p} />
      <Strip
        tiles={[...o.countTiles, ...o.savingsTiles]}
        p={p}
        label={ui.sections.pool}
      />
      <div className="gh-tray gh-tray--part">
        <StepBoard env={p} scope="overview" id="gh-board-overview" />
      </div>
      <div className="gh-grid">
        <Tray
          id="gh-machines"
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
          className="gh-tray--bare gh-grid__machines"
        >
          {o.machines.cards.length === 0 ? (
            <Empty>
              {o.machines.empty} <LinkTo item={o.machines.addLink} p={p} />
            </Empty>
          ) : (
            <ul className="gh-bench">
              {o.machines.cards.map((c) => {
                const m = data.machines.find((x) => x.id === c.machineId);
                if (!m) return null;
                return (
                  <li key={c.machineId}>
                    <Planter
                      m={m}
                      p={p}
                      foot={<LinkTo item={c.link} p={p} className="gh-link" />}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </Tray>
        <Tray
          id="gh-next"
          title={o.nextToStart.title}
          cli={o.nextToStart.cli}
          className="gh-grid__next"
          actions={<LinkTo item={o.nextToStart.link} p={p} className="gh-link" />}
        >
          {o.nextToStart.rows.length === 0 ? (
            <Empty>{o.nextToStart.empty}</Empty>
          ) : (
            <ol className="gh-seeds">
              {o.nextToStart.rows.map((r, i) => (
                <li key={r.id}>
                  <span className="gh-seeds__n">{i + 1}</span>
                  <span className="gh-seed" aria-hidden="true">
                    {r.status === ui.jobState.reserved ? '◉' : '•'}
                  </span>
                  <span className="gh-seeds__job">{r.job}</span>
                  <span className="gh-seeds__when">{r.when}</span>
                  <span className="gh-seeds__why">
                    <Tag role={roleOfTone(r.tone)} glyph={glyphOfTone(r.tone)}>
                      {r.status}
                    </Tag>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Tray>
        <Tray
          id="gh-best"
          title={o.bestNext.title}
          cli={o.bestNext.cli}
          className="gh-grid__best"
        >
          <p className="gh-sentence">{o.bestNext.line}</p>
          <p className="gh-number">{o.bestNext.saves}</p>
          <LinkTo item={o.bestNext.link} p={p} className="gh-link" />
        </Tray>
        <Tray
          id="gh-routing"
          title={o.routing.title}
          cli={o.routing.cli}
          className="gh-grid__routing"
          actions={<LinkTo item={o.routing.link} p={p} className="gh-link" />}
        >
          {o.routing.labels.length === 0 ? (
            <Empty>{o.routing.empty}</Empty>
          ) : (
            <ul className="gh-tags">
              {o.routing.labels.map((l) =>
                looseLabels.has(l) ? (
                  <Stake key={l} role="waiting" glyph="◷" word={l}>
                    {ui.graph.looseLabel}
                  </Stake>
                ) : (
                  <Tag key={l} as="li">
                    {l}
                  </Tag>
                ),
              )}
            </ul>
          )}
        </Tray>
      </div>
      <JobsOverTime p={p} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

export function Machines(p: P) {
  const { data, ui } = p;
  const m = data.machinesList;
  const [q, setQ] = useState('');
  const rows = m.rows.filter((r) =>
    r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="gh-machines">
      <div className="gh-tools">
        <label className="gh-field">
          <span className="gh-sr">{m.search}</span>
          <input
            className="gh-input"
            type="search"
            placeholder={m.search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <ul className="gh-tags" aria-label={m.chips.label}>
          {m.chips.chips.map((c) => (
            <Tag key={c.id} as="li" role={c.id === 'drained' ? 'waiting' : 'plain'}>
              {c.label} {c.count}
            </Tag>
          ))}
        </ul>
        <LinkTo
          item={m.primary}
          p={p}
          className="gh-btn gh-btn--primary gh-tools__primary"
        />
      </div>
      {rows.length === 0 ? (
        <Empty>{m.empty}</Empty>
      ) : (
        <table className="gh-table gh-table--rows gh-table--machines">
          <caption className="gh-sr">{m.caption}</caption>
          <thead>
            <tr>
              {m.columns.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  className={c.id === 'action' ? 'gh-sr' : undefined}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const mac = data.machines.find((x) => x.id === r.id);
              const attention = mac
                ? mac.state === 'offline' || mac.overBudget
                  ? 'problem'
                  : mac.state === 'drained'
                    ? 'waiting'
                    : null
                : null;
              return (
                <tr key={r.id} data-attention={attention ?? undefined}>
                  <td data-label={m.columns[0]?.label} className="gh-cell--name">
                    <span className="gh-pot" aria-hidden="true">
                      ╰─╯
                    </span>
                    <Link className="gh-strong" to={p.href('machine')}>
                      {r.name}
                    </Link>
                  </td>
                  <td data-label={m.columns[1]?.label}>{r.system}</td>
                  <td data-label={m.columns[2]?.label}>
                    {r.poolCpu.percent === null ? null : (
                      <BlockMeter percent={r.poolCpu.percent} cells={8} />
                    )}{' '}
                    {r.pool}
                  </td>
                  <td data-label={m.columns[3]?.label}>{r.budget}</td>
                  <td data-label={m.columns[4]?.label}>
                    {mac ? <MachineTag m={mac} p={p} /> : r.state}
                  </td>
                  <td className="gh-cell--action">
                    <LinkTo item={r.action} p={p} className="gh-btn" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="gh-sr">{ui.hints.machinesIntro}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- setup > one machine

function TableBlock({ b, p }: { b: Extract<Block, { kind: 'table' }>; p: P }) {
  const [all, setAll] = useState(false);
  const shown = all ? b.rows : b.rows.slice(0, 8);
  return (
    <>
      <table className="gh-table">
        <caption className="gh-small gh-quiet">{b.caption}</caption>
        <thead>
          <tr>
            {b.columns.map((c) => (
              <th key={c.id} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} data-label={b.columns[j]?.label}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {b.rows.length > 8 && !all ? (
        <button type="button" className="gh-link" onClick={() => setAll(true)}>
          {p.ui.actions.seeAll}
        </button>
      ) : null}
    </>
  );
}

function BlockView({ b, p, i }: { b: Block; p: P; i: number }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="gh-lines">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'gh-quiet' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="gh-minis">
          {b.tiles.map((t) => (
            <div key={t.id}>
              <dt className="gh-small">{t.label}</dt>
              <dd className="gh-number">
                {t.value}
                {t.unit ? <span className="gh-small"> {t.unit}</span> : null}
              </dd>
              {t.note ? <dd className="gh-small gh-quiet">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table':
      return <TableBlock b={b} p={p} />;
    case 'choice':
      return (
        <fieldset className="gh-choice">
          <legend className="gh-small">{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="gh-check">
              <input
                type="radio"
                name={`gh-choice-${i}-${b.label}`}
                defaultChecked={o.selected}
              />
              <span>
                {o.label}
                {o.help ? <small className="gh-quiet"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="gh-fieldrow">
          <span className="gh-small">{b.label}</span>
          <span>
            <input
              className="gh-input gh-input--short"
              type="text"
              defaultValue={b.value}
            />
            {b.unit ? <span className="gh-small"> {b.unit}</span> : null}
          </span>
          {b.help ? <small className="gh-quiet">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="gh-check">
          <input type="checkbox" role="switch" defaultChecked={b.on} />
          <span>
            {b.label} <small className="gh-quiet">{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="gh-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="gh-quiet"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button type="button" className={`gh-btn${b.danger ? ' gh-btn--danger' : ''}`}>
            {b.label}
          </button>
        </p>
      );
  }
}

/** The pool size as an empty pot: two level meters and one empty hole per slot. No plants. */
function PoolPot({ p }: { p: P }) {
  const m = p.data.machines.find((x) => x.id === p.data.machinePage.machineId);
  if (!m || !m.pool) return null;
  const f = p.ui.facts;
  return (
    <div className="gh-planter gh-planter--pot" data-state="online">
      <p className="gh-pot__row">
        <span className="gh-small">{f.cpu}</span>
        <BlockMeter percent={(m.pool.cpus / m.cores) * 100} cells={8} />
        <span>
          {m.pool.cpus} {p.ui.shell.of} {m.cores}
        </span>
      </p>
      <p className="gh-pot__row">
        <span className="gh-small">{f.memory}</span>
        <BlockMeter percent={(m.pool.memoryGib / m.memoryGb) * 100} cells={8} />
        <span>
          {m.pool.memoryGib} {p.ui.shell.of} {m.memoryGb} GiB
        </span>
      </p>
      <p className="gh-pot__holes" aria-hidden="true">
        {Array.from({ length: m.slotsTotal }, () => '  ◡  ').join('')}
      </p>
      <div className="gh-planter__soil" aria-hidden="true" />
      <p className="gh-small gh-quiet gh-pot__slots">
        {p.ui.graph.facts.slots} {m.slotsTotal}
      </p>
    </div>
  );
}

export function MachineScreen(p: P) {
  const { data, ui } = p;
  const page = data.machinePage;
  const m = data.machines.find((x) => x.id === page.machineId);
  const card = data.overview.machines.cards.find((c) => c.machineId === page.machineId);
  return (
    <div className="gh-machine">
      <header className="gh-head">
        <h1 className="gh-title">{m?.name ?? ''}</h1>
        {m ? (
          <>
            <span className="gh-head__sys">
              {ui.os[m.os]} {m.arch}
            </span>
            <MachineTag m={m} p={p} />
          </>
        ) : null}
        {card ? (
          <LinkTo item={card.link} p={p} className="gh-link gh-head__open" />
        ) : null}
      </header>
      <p className="gh-lead">{data.pages.machine.lead}</p>
      <p className="gh-tools">
        <button type="button" className="gh-btn">
          {page.stop}
        </button>
        <span className="gh-quiet">{page.hint}</span>
      </p>
      <nav className="gh-jump" aria-label={ui.shell.youAreHere}>
        <ul className="gh-tags">
          {page.sections.map((s, i) => (
            <li key={s.id}>
              <a className="gh-tag" href={`#gh-m-${s.id}`}>
                {i + 1} {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="gh-sections">
        {page.sections.map((s, i) => (
          <Tray
            key={s.id}
            id={`gh-m-${s.id}`}
            title={`${i + 1} ${s.title}`}
            level={2}
            tone={s.id === 'remove' ? 'problem' : undefined}
            className={s.id === 'remove' ? 'gh-tray--remove' : undefined}
          >
            {s.id === 'pool-size' ? <PoolPot p={p} /> : null}
            {s.blocks.map((b, j) => (
              <BlockView key={`${s.id}-${j}`} b={b} p={p} i={j} />
            ))}
          </Tray>
        ))}
      </div>
      <p className="gh-savebar">
        <span className="gh-quiet">{page.saveBar.unsaved}</span>
        <button type="button" className="gh-btn" disabled>
          {page.saveBar.cancel}
        </button>
        <button type="button" className="gh-btn gh-btn--primary" disabled>
          {page.saveBar.save}
        </button>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

export function Repositories(p: P) {
  const { data, ui } = p;
  const r = data.repoSetup;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const needs = r.groups.find((g) => g.id === 'needs-you');
  const lists = r.groups.filter((g) => g.id !== 'needs-you');
  const labelsOf = (name: string) =>
    data.repositories.find((x) => x.fullName === name)?.labels ?? [];
  const tickedIn = (id: string) =>
    lists.find((g) => g.id === id)?.rows.filter((x) => ticked.has(x.id)).length ?? 0;
  return (
    <div className="gh-repos">
      {needs && needs.rows.length > 0 ? (
        <ul className="gh-stakes" aria-label={needs.section.title}>
          {needs.rows.map((row) => (
            <Stake
              key={row.id}
              role="waiting"
              glyph="◷"
              word={needs.section.title}
              action={
                <a className="gh-btn" href="#gh-using-h">
                  {ui.actions.open}
                </a>
              }
            >
              {row.name}
              {row.aside ? ` · ${row.aside}` : ''}
            </Stake>
          ))}
        </ul>
      ) : null}
      <Strip tiles={r.tiles} p={p} label={data.pages.repositories.title} />
      <p className="gh-note">
        <Tag role="note" glyph="●">
          {ui.severity.note}
        </Tag>{' '}
        {r.note.text}{' '}
        <button type="button" className="gh-btn">
          {r.note.action}
        </button>
      </p>
      <div className="gh-pair">
        {lists.map((g) => (
          <Tray
            key={g.id}
            id={g.id === 'using' ? 'gh-using' : `gh-${g.id}`}
            title={g.section.title}
            count={g.section.count}
            cli={g.section.cli}
            actions={
              g.id === 'using' && ticked.size === 0 ? (
                <button type="button" className="gh-btn gh-btn--primary">
                  {r.actionBar.add}
                </button>
              ) : null
            }
          >
            {g.rows.length === 0 ? (
              <Empty>{g.empty}</Empty>
            ) : (
              <ul className="gh-ticks">
                {g.rows.map((row) => (
                  <li key={row.id}>
                    <label className="gh-check" title={row.locked ?? undefined}>
                      <input
                        type="checkbox"
                        disabled={row.locked !== null}
                        checked={ticked.has(row.id)}
                        onChange={() => toggle(row.id)}
                      />
                      <span className="gh-strong">{row.name}</span>
                    </label>
                    <span className="gh-tags">
                      {labelsOf(row.name).map((l) => (
                        <Tag key={l}>{l}</Tag>
                      ))}
                      {row.aside ? <Tag role="waiting">{row.aside}</Tag> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Tray>
        ))}
        <Tray id="gh-app" title={r.githubApp.title} cli={r.githubApp.cli}>
          <dl className="gh-lines">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Tray>
        <Tray id="gh-switch" title={r.switchPane.title} cli={r.switchPane.cli}>
          <p>{r.switchPane.text}</p>
          <button type="button" className="gh-btn">
            {r.switchPane.button}
          </button>
        </Tray>
      </div>
      {ticked.size > 0 ? (
        <div className="gh-actionbar" role="group" aria-label={r.actionBar.selected}>
          <span className="gh-number">{ticked.size}</span>
          <span>{r.actionBar.selected}</span>
          <button type="button" className="gh-btn">
            {r.actionBar.add}
          </button>
          {lists.map((g) =>
            g.action ? (
              <button
                key={g.id}
                type="button"
                className="gh-btn gh-btn--primary"
                disabled={tickedIn(g.id) === 0}
                title={tickedIn(g.id) === 0 ? (g.action.locked ?? undefined) : undefined}
              >
                {g.action.label}
              </button>
            ) : null,
          )}
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

export function Suggestions(p: P) {
  const { data } = p;
  const s = data.suggestions;
  const [first, ...rest] = s.rows;
  const max = Math.max(1, ...s.rows.map((r) => r.minutes));
  return (
    <div className="gh-suggest">
      <div className="gh-tools">
        <div role="radiogroup" aria-label={s.views.label} className="gh-segment">
          {s.views.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={o.current}
              className="gh-segment__item"
            >
              {o.label}
            </button>
          ))}
        </div>
        <ul className="gh-tags" aria-label={s.projects.label}>
          {s.projects.chips.map((c) => (
            <Tag
              key={c.id}
              as="li"
              role={c.current ? 'ok' : 'plain'}
              glyph={c.current ? '✓' : undefined}
            >
              {c.label}
            </Tag>
          ))}
        </ul>
      </div>
      {first ? (
        <Tray
          id="gh-first"
          title={`${first.rank} ${first.title}`}
          className="gh-lead-tray"
        >
          <div className="gh-lead-tray__body">
            <div>
              <p className="gh-sentence">
                {first.fixLabel} {first.fix}
              </p>
              <p className="gh-small">
                <span className="gh-quiet">{s.columns[2]?.label}</span> {first.sure}{' '}
                <span className="gh-quiet">{s.columns[4]?.label}</span> {first.who}
              </p>
            </div>
            <div className="gh-saving">
              <span className="gh-small gh-quiet">{s.columns[3]?.label}</span>
              <span className="gh-number gh-number--big">{first.saves}</span>
            </div>
          </div>
          <button type="button" className="gh-btn gh-btn--primary">
            {s.primary}
          </button>
        </Tray>
      ) : (
        <Empty>{s.empty}</Empty>
      )}
      {rest.length > 0 ? (
        <Tray
          id="gh-list"
          title={s.section.title}
          count={s.section.count}
          cli={s.section.cli}
        >
          <table className="gh-table gh-table--plain">
            <caption className="gh-sr">{s.caption}</caption>
            <thead>
              <tr>
                {s.columns.map((c) => (
                  <th key={c.id} scope="col">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rest.map((r) => (
                <tr key={r.id}>
                  <td data-label={s.columns[0]?.label}>{r.rank}</td>
                  <td data-label={s.columns[1]?.label}>
                    <span className="gh-strong">{r.title}</span>
                    <br />
                    <span className="gh-small gh-quiet">
                      {r.fixLabel} {r.fix}
                    </span>
                  </td>
                  <td data-label={s.columns[2]?.label}>{r.sure}</td>
                  <td data-label={s.columns[3]?.label}>
                    <BlockMeter percent={(r.minutes / max) * 100} cells={8} /> {r.saves}
                  </td>
                  <td data-label={s.columns[4]?.label}>{r.who}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tray>
      ) : null}
    </div>
  );
}
