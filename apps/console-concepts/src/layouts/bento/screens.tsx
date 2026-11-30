// Bento: the screens. Each is a set of tiles in one grid. Size is weight: one lead tile per screen; fill is state;
// the primary action is a tile (drawn by the frame). All words come from the data layer.
import { useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { Block, Timeline, TimelineSpan, TimelineState, Tone } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { DEFAULT_THEME, useMode, usePrefs } from '../../kit/theme.tsx';
import { layoutBySlug } from '../registry.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { GLYPH, Go, List, Meters, NumTile, Pills, State, Tile } from './parts.tsx';

type P = LayoutProps;

const copyOf = (p: P) => p.ui.actions.copy;
const tileProps = (p: P) => ({ copy: copyOf(p) });

/** The key of a run from its number (`#4118`). */
const runKey = (runId: string) => `r-${runId.replace(/\D/g, '')}`;

// ---------------------------------------------------------------------------------------------- overview

const SPAN_ROLE: Record<TimelineState, string> = {
  running: 'accent',
  waiting_runner: 'waiting',
  waiting_room: 'waiting',
  reserved: 'info',
  forecast: 'info',
  no_runner_fits: 'problem',
  timer_ran_out: 'problem',
  done: 'ok',
  failed: 'problem',
};

const pctOf = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="bt-span"
      data-role={SPAN_ROLE[s.state]}
      data-kind={s.kind}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pctOf(s.start, t),
          '--len': pctOf(Math.max(end - s.start, 2), t),
        } as CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span> {s.label}
    </span>
  );
}

/** The slot chart folded to the machines that have a span; the table of the same rows is one switch away. */
function Chart({ t, copy, w, o }: { t: Timeline; copy: string; w: string; o: number }) {
  const [table, setTable] = useState(() =>
    typeof window === 'undefined'
      ? false
      : window.matchMedia('(max-width: 767px)').matches,
  );
  const machines = t.machines.filter((m) => m.slots.some((s) => s.spans.length > 0));
  return (
    <Tile
      w={w}
      o={o}
      title={t.section.title}
      glyph="▸"
      cli={t.section.cli}
      copy={copy}
      headEnd={
        <button
          type="button"
          className="bt-pill"
          aria-pressed={table}
          onClick={() => setTable((v) => !v)}
        >
          {t.showAsTable}
        </button>
      }
    >
      {table ? (
        <List
          caption={t.label}
          columns={t.columns}
          rows={t.rows.map((r) => ({
            id: r.id,
            cells: [r.slot, r.job, r.state, r.start, r.end],
          }))}
        />
      ) : (
        <div className="bt-chart" role="img" aria-label={t.label}>
          {machines.map((m) => (
            <div key={m.machineId} className="bt-chart__m">
              <h3 className="bt-sub">{m.name}</h3>
              {m.slots
                .filter((s) => s.spans.length > 0)
                .map((slot) => (
                  <div key={slot.id} className="bt-chart__row">
                    <span className="bt-chart__label">{slot.label}</span>
                    <span className="bt-chart__track">
                      {slot.spans.map((s) => (
                        <Span key={s.id} s={s} t={t} />
                      ))}
                    </span>
                  </div>
                ))}
            </div>
          ))}
          <p className="bt-dim">
            {t.legendTitle}:{' '}
            {t.legend.map((l) => (
              <span key={l.state}>
                {l.glyph} {l.word}{' '}
              </span>
            ))}
          </p>
        </div>
      )}
    </Tile>
  );
}

function Overview(p: P) {
  const { data, ui, href } = p;
  const o = data.overview;
  const c = copyOf(p);
  const waiting = data.needsYou.length > 0;
  const doctor = data.findings.length;
  const st = ui.machineState;
  return (
    <div className="bt-grid" data-side="true">
      <div className="bt-side">
        <Tile
          w="wl"
          o={1}
          rows={2}
          id="bt-needs"
          title={ui.sections.needsYou}
          glyph="◷"
          count={data.needsYou.length}
          fill={waiting ? 'waiting' : 'ok'}
          copy={c}
        >
          {waiting ? (
            <ul className="bt-rows bt-rows--plain">
              {data.needsYou.map((n) => (
                <li key={n.id} className="bt-need">
                  <span className="bt-lead">{n.text}</span>
                  <Link className="bt-link" to={href(n.screen)}>
                    {n.action}
                    <span aria-hidden="true"> →</span>
                  </Link>
                </li>
              ))}
              {doctor > 0 ? (
                <li className="bt-need bt-need--one">
                  <span className="bt-lead">
                    <State tone="problem">{ui.sections.doctor}</State>{' '}
                    <strong>{doctor}</strong>
                  </span>
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="bt-lead">{ui.empty.needsYou}</p>
          )}
        </Tile>
        <Tile
          w="w4w"
          o={7}
          title={o.nextToStart.title}
          glyph="◷"
          count={o.nextToStart.count}
          cli={o.nextToStart.cli}
          copy={c}
          foot={<Go item={o.nextToStart.link} href={href} />}
        >
          {o.nextToStart.rows.length === 0 ? (
            <p className="bt-dim">{o.nextToStart.empty}</p>
          ) : (
            <ol className="bt-rows">
              {o.nextToStart.rows.map((r, i) => (
                <li key={r.id} className="bt-row">
                  <span className="bt-row__n">{i + 1}</span>
                  <span className="bt-row__main">
                    <strong>{r.job}</strong>
                    <span className="bt-dim">
                      <State tone={r.tone}>{r.status}</State> {r.when}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Tile>
        <Tile
          w="w5"
          o={14}
          title={o.bestNext.title}
          glyph="◇"
          fill="note"
          copy={c}
          foot={<Go item={o.bestNext.link} href={href} />}
        >
          <p className="bt-lead">{o.bestNext.line}</p>
          <p className="bt-dim">{o.bestNext.saves}</p>
        </Tile>
      </div>
      {o.countTiles.map((t, i) => (
        <NumTile key={t.id} tile={t} href={href} w="w3" o={2 + i} />
      ))}
      <Tile
        w="w8"
        o={6}
        id="bt-board"
        title={ui.steps.title}
        glyph="▸"
        cli={null}
        copy={c}
        className="bt-tile--part"
      >
        <StepBoard env={p} scope="overview" id="bt-board-overview" bare />
      </Tile>
      {o.machines.cards.map((m, i) => {
        const sw = (m.status ?? '').toLowerCase();
        const bad = sw === ui.overBudget.toLowerCase();
        const dim = sw === st.offline.toLowerCase() || sw === st.drained.toLowerCase();
        const glyph = bad
          ? '✗'
          : sw === st.offline.toLowerCase()
            ? '○'
            : sw === st.drained.toLowerCase()
              ? '◌'
              : sw === st.busy.toLowerCase()
                ? '▸'
                : '✓';
        return (
          <Tile
            key={m.machineId}
            w="w4"
            o={8 + i}
            title={m.title}
            glyph={glyph}
            fill={bad ? 'problem' : undefined}
            className={dim ? 'bt-tile--dim' : undefined}
            copy={c}
            foot={<Go item={m.link} href={href} />}
          >
            {m.status ? <p className="bt-state-word">{m.status}</p> : null}
            <div className="bt-meters">
              <Meters meter={m.cpu} />
              <Meters meter={m.memory} />
            </div>
            <p className="bt-dim">{m.running}</p>
          </Tile>
        );
      })}
      {o.machines.cards.length === 0 ? (
        <Tile w="w12" o={8} title={o.machines.title} copy={c}>
          <p className="bt-dim">{o.machines.empty}</p>
        </Tile>
      ) : null}
      <div className="bt-ghost" data-w="w4" data-o="9">
        <Go
          item={o.machines.addLink}
          href={href}
          className="bt-ghost__link"
          arrow={false}
        />
      </div>
      {o.savingsTiles.map((t, i) => (
        <NumTile key={t.id} tile={t} href={href} w="w2" o={15 + i} />
      ))}
      <Tile
        w="w3r"
        o={17}
        title={o.routing.title}
        glyph="◇"
        cli={o.routing.cli}
        copy={c}
        foot={<Go item={o.routing.link} href={href} />}
      >
        {o.routing.labels.length === 0 ? (
          <p className="bt-dim">{o.routing.empty}</p>
        ) : (
          <ul className="bt-chips">
            {o.routing.labels.map((l) => (
              <li key={l}>
                <code>{l}</code>
              </li>
            ))}
          </ul>
        )}
      </Tile>
      <Chart t={o.timeline} copy={c} w="w12" o={20} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machines

function Machines(p: P) {
  const { data, ui, href } = p;
  const m = data.machinesList;
  const c = copyOf(p);
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('all');
  const st = ui.machineState;
  const taking = [st.online, st.busy];
  const rows = m.rows.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q.toLowerCase())) return false;
    if (chip === 'active') return taking.includes(r.state);
    if (chip === 'drained') return r.state === st.drained;
    if (chip === 'draining') return false;
    return true;
  });
  const chips = m.chips.chips.some((x) => x.id === 'all')
    ? m.chips.chips
    : [
        {
          id: 'all',
          label: ui.filters.all,
          count: m.rows.length,
          current: true,
          cli: null,
        },
        ...m.chips.chips,
      ];
  return (
    <div className="bt-grid">
      <Tile w="w4" o={1} title={m.search} glyph="❯" copy={c} bare>
        <label className="bt-search">
          <span className="bt-prompt" aria-hidden="true">
            ❯
          </span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={m.search}
            aria-label={m.search}
          />
        </label>
      </Tile>
      <Tile w="w8" o={2} title={m.chips.label} copy={c} bare>
        <Pills label={m.chips.label} items={chips} current={chip} onPick={setChip} />
      </Tile>
      <Tile
        w="w12"
        o={3}
        lead
        title={m.section.title}
        glyph="▸"
        count={rows.length}
        cli={m.section.cli}
        copy={c}
        foot={<span className="bt-dim">{m.countText}</span>}
      >
        {rows.length === 0 ? (
          <div className="bt-empty">
            <p className="bt-dim">{m.empty}</p>
            <div className="bt-ghost">
              <Go item={m.primary} href={href} className="bt-ghost__link" arrow={false} />
            </div>
          </div>
        ) : (
          <List
            className="bt-list--machines"
            caption={m.caption}
            columns={m.columns}
            rows={rows.map((r) => {
              const bad = r.state === st.drained || r.state === st.offline;
              return {
                id: r.id,
                cells: [
                  <Link key="n" className="bt-name" to={href('machine')}>
                    {r.name}
                  </Link>,
                  r.system,
                  <div key="p" className="bt-meters">
                    <Meters meter={r.poolCpu} wide />
                    <Meters meter={r.poolMemory} wide />
                  </div>,
                  r.budget,
                  <State key="s" tone={bad ? 'off' : 'ok'}>
                    {r.state}
                  </State>,
                  <Go key="a" item={r.action} href={href} />,
                ],
              };
            })}
          />
        )}
      </Tile>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({
  b,
  seeAll,
  more,
  setMore,
}: {
  b: Block;
  seeAll: string;
  more: boolean;
  setMore: (v: boolean) => void;
}) {
  const [on, setOn] = useState(b.kind === 'switch' ? b.on : false);
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="bt-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="bt-dots" aria-hidden="true" />
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'bt-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <ul className="bt-minis">
          {b.tiles.map((t) => (
            <li key={t.id} className="bt-mini">
              <span className="bt-dim">{t.label}</span>
              <strong>
                {t.value}
                {t.unit ? <small> {t.unit}</small> : null}
              </strong>
              <span className="bt-dim">{t.note}</span>
            </li>
          ))}
        </ul>
      );
    case 'table': {
      const rows = more ? b.rows : b.rows.slice(0, 6);
      return (
        <>
          <List
            caption={b.caption}
            columns={b.columns}
            rows={rows.map((r, i) => ({ id: `${b.caption}-${i}`, cells: [...r] }))}
          />
          {b.rows.length > 6 && !more ? (
            <button type="button" className="bt-pill" onClick={() => setMore(true)}>
              {seeAll} {b.rows.length}
            </button>
          ) : null}
        </>
      );
    }
    case 'choice':
      return (
        <fieldset className="bt-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="bt-radio">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="bt-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="bt-field">
          <span>{b.label}</span>
          <span className="bt-field__row">
            <input type="text" defaultValue={b.value} inputMode="decimal" />
            {b.unit ? <span className="bt-dim">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="bt-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <div className="bt-switch">
          <button
            type="button"
            role="switch"
            aria-checked={on}
            className="bt-pill"
            onClick={() => setOn((v) => !v)}
          >
            {b.label}
          </button>
          <span className="bt-dim">{b.text}</span>
        </div>
      );
    case 'check':
      return (
        <label className="bt-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="bt-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <button
          type="button"
          className="bt-btn"
          data-danger={b.danger ? 'true' : undefined}
        >
          {b.label}
        </button>
      );
  }
}

/** Visual place of each section number on the tray (1300 px and up) and its width class. */
const SECTION_LAYOUT: Record<
  number,
  { w: string; od: number; lead?: boolean; rows?: number }
> = {
  1: { w: 'w4', od: 2, rows: 2 },
  2: { w: 'w12', od: 8 },
  3: { w: 'w4', od: 5 },
  4: { w: 'w4', od: 6 },
  5: { w: 'w4', od: 7 },
  6: { w: 'w4', od: 4 },
  7: { w: 'w4', od: 9 },
  8: { w: 'w8', od: 3, lead: true },
  9: { w: 'w12', od: 10 },
};

function MachineScreen(p: P) {
  const { data, ui } = p;
  const m = data.machinePage;
  const c = copyOf(p);
  const [dirty, setDirty] = useState(false);
  const [gen, setGen] = useState(0);
  const [more, setMore] = useState(false);
  const poolIdx = Math.max(
    0,
    m.sections.findIndex((s) => /pool/.test(s.id)),
  );
  return (
    <form
      key={gen}
      className="bt-grid"
      data-side="true"
      onChange={() => setDirty(true)}
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="bt-side">
        <nav
          className="bt-tile bt-jump"
          data-w="w8"
          data-o="1"
          data-od="1"
          aria-label={ui.steps.view.label}
        >
          <ol className="bt-jump__list">
            {m.sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#bt-${s.id}`} data-lead={i === poolIdx ? 'true' : undefined}>
                  <span className="bt-num-mark">{i + 1}</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <section
          className="bt-tile bt-quiet"
          data-w="w4"
          data-o="1"
          data-od="2"
          data-tile
          tabIndex={-1}
          aria-label={m.stop}
        >
          <button type="button" className="bt-btn bt-btn--quiet">
            <span aria-hidden="true">⏸</span> {m.stop}
          </button>
          <p className="bt-dim">{m.hint}</p>
        </section>
        {dirty ? (
          <div className="bt-savebar" role="group" aria-label={m.saveBar.unsaved}>
            <span>{m.saveBar.unsaved}</span>
            <span className="bt-savebar__btns">
              <button
                type="button"
                className="bt-btn bt-btn--quiet"
                onClick={() => {
                  setDirty(false);
                  setGen((g) => g + 1);
                }}
              >
                {m.saveBar.cancel}
              </button>
              <button
                type="button"
                className="bt-btn bt-btn--accent"
                onClick={() => setDirty(false)}
              >
                {m.saveBar.save}
              </button>
            </span>
          </div>
        ) : null}
      </div>
      {m.sections.map((s, i) => {
        const n = i + 1;
        const lay = SECTION_LAYOUT[n] ?? { w: 'w4', od: 20 + n };
        const danger = n === m.sections.length;
        return (
          <Tile
            key={s.id}
            id={`bt-${s.id}`}
            w={lay.w}
            o={5 + n}
            od={lay.od + 1}
            rows={lay.rows}
            title={`${n} ${s.title}`}
            fill={i === poolIdx ? 'lead' : danger ? 'problem' : undefined}
            copy={c}
          >
            <div className="bt-blocks">
              {s.blocks.map((b, j) => (
                <BlockView
                  key={`${s.id}-${j}`}
                  b={b}
                  seeAll={ui.actions.seeAll}
                  more={more}
                  setMore={setMore}
                />
              ))}
            </div>
          </Tile>
        );
      })}
    </form>
  );
}

// ---------------------------------------------------------------------------------------------- pool

function PoolScreen(p: P) {
  const { data, ui, href } = p;
  const o = data.pool;
  const c = copyOf(p);
  const [view, setView] = useState<'tree' | 'board'>('tree');
  const st = ui.steps;
  return (
    <div className="bt-grid" data-side="true">
      {o.tiles.map((t, i) => (
        <NumTile key={t.id} tile={t} href={href} w="w3" o={1 + i} />
      ))}
      <PartsLive env={p}>
        <Tile
          w="w12"
          o={5}
          lead
          id="bt-view"
          title={ui.graph.title}
          glyph="▸"
          copy={c}
          className="bt-tile--part"
          headEnd={
            <Pills
              label={st.view.label}
              items={[
                { id: 'tree', label: st.view.tree },
                { id: 'board', label: st.view.board },
              ]}
              current={view}
              onPick={(v) => setView(v === 'board' ? 'board' : 'tree')}
            />
          }
        >
          {view === 'board' ? (
            <StepBoard env={p} scope="overview" id="bt-board-pool" bare />
          ) : (
            <PoolTree env={p} id="bt-tree" />
          )}
        </Tile>
      </PartsLive>
      <Tile
        w="w7"
        o={6}
        title={o.queuePlan.title}
        glyph="◷"
        count={o.queuePlan.count}
        cli={o.queuePlan.cli}
        copy={c}
        foot={<Go item={o.queuePlan.link} href={href} />}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p className="bt-dim">{o.queuePlan.empty}</p>
        ) : (
          <List
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rows={o.queuePlan.rows.map((r) => ({
              id: r.id,
              fill: r.needsYou ? 'waiting' : undefined,
              cells: [
                r.position,
                <>
                  <strong>{r.job}</strong>
                  <span className="bt-dim">
                    {' '}
                    {r.repository} {r.runId}
                  </span>
                </>,
                <>
                  {r.why}{' '}
                  {r.needsYou ? (
                    <span className="bt-state" data-c="waiting">
                      <span aria-hidden="true">◷</span> {r.needsYou}
                    </span>
                  ) : null}
                </>,
                r.start,
                r.place,
              ],
            }))}
          />
        )}
      </Tile>
      <div className="bt-side">
        <Tile
          w="w5"
          o={7}
          title={o.running.title}
          glyph="▸"
          count={o.running.count}
          cli={o.running.cli}
          copy={c}
        >
          {o.running.rows.length === 0 ? (
            <p className="bt-dim">{o.running.empty}</p>
          ) : (
            <List
              caption={o.running.caption}
              columns={o.running.columns}
              rows={o.running.rows.map((r) => ({
                id: r.id,
                cells: [
                  <Link key="j" className="bt-name" to={href('jobs')}>
                    {r.job}
                  </Link>,
                  r.place,
                  <State key="s" tone={r.tone}>
                    {r.state}
                  </State>,
                  r.timer,
                ],
              }))}
            />
          )}
        </Tile>
      </div>
      <Tile
        w="w7"
        o={8}
        title={o.machines.title}
        glyph="◇"
        count={o.machines.count}
        cli={o.machines.cli}
        copy={c}
      >
        {o.machines.rows.length === 0 ? (
          <p className="bt-dim">{o.machines.empty}</p>
        ) : (
          <List
            caption={o.machines.caption}
            columns={o.machines.columns}
            rows={o.machines.rows.map((r) => ({
              id: r.id,
              cells: [
                <Link key="n" className="bt-name" to={href('machine')}>
                  {r.name}
                </Link>,
                r.state,
                r.slots,
                <>
                  {r.now}
                  {r.why ? <span className="bt-dim"> {r.why}</span> : null}
                </>,
              ],
            }))}
          />
        )}
      </Tile>
      <Tile
        w="w5"
        o={9}
        title={o.routing.title}
        glyph="◇"
        count={o.routing.count}
        cli={o.routing.cli}
        copy={c}
      >
        {o.routing.rows.length === 0 ? (
          <p className="bt-dim">{o.routing.empty}</p>
        ) : (
          <List
            caption={o.routing.caption}
            columns={o.routing.columns}
            rows={o.routing.rows.map((r) => ({
              id: r.label,
              cells: [<code key="c">{r.label}</code>, r.jobs, r.runners],
            }))}
          />
        )}
      </Tile>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

const GROUP_OF: Record<string, readonly string[]> = {
  queued: ['queued', 'reserved'],
  running: ['starting', 'running'],
  done: ['succeeded', 'failed', 'timed_out', 'lost', 'cancelled'],
};

function JobsScreen(p: P) {
  const { data, ui, href } = p;
  const j = data.jobsList;
  const c = copyOf(p);
  const [chip, setChip] = useState('all');
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const rows = j.rows.filter((r) => {
    const g = GROUP_OF[chip];
    if (g && !g.includes(r.state)) return false;
    if (q) {
      const hay = `${r.name} ${r.repository} ${r.runId}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });
  return (
    <div className="bt-grid">
      <Tile w="w8" o={1} title={j.stateChips.label} copy={c} bare>
        <Pills
          label={j.stateChips.label}
          items={j.stateChips.chips}
          current={chip}
          onPick={setChip}
        />
      </Tile>
      <Tile w="w4" o={2} title={j.view.label} copy={c} bare>
        <Pills
          label={j.view.label}
          items={j.view.options}
          current={view}
          onPick={setView}
        />
      </Tile>
      <Tile w="w4" o={3} title={j.search.label} copy={c} bare>
        <label className="bt-search">
          <span className="bt-prompt" aria-hidden="true">
            ❯
          </span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={j.search.placeholder}
            aria-label={j.search.label}
          />
        </label>
      </Tile>
      <Tile w="w8" o={4} title={j.filters.toggle} copy={c} bare>
        <details className="bt-filters">
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="bt-filters__fields">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="bt-field">
                <span>{f.label}</span>
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
      </Tile>
      <Tile
        w="w12"
        o={5}
        lead
        title={j.section.title}
        glyph="▸"
        count={rows.length}
        cli={j.section.cli}
        copy={c}
        foot={
          <span className="bt-foot__end">
            <span className="bt-dim">{j.footer}</span>
            <button type="button" className="bt-pill">
              {j.export}
            </button>
          </span>
        }
      >
        {rows.length === 0 ? (
          <p className="bt-dim">{ui.empty.jobs}</p>
        ) : (
          <List
            className="bt-list--jobs"
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rows={rows.map((r) => ({
              id: r.id,
              fill:
                r.state === 'queued' && r.why && /label/.test(r.why)
                  ? 'waiting'
                  : undefined,
              cells: [
                <>
                  <span className="bt-job">
                    <span className="bt-glyph" aria-hidden="true">
                      {GLYPH[r.tone]}
                    </span>{' '}
                    <strong>{r.name}</strong>
                  </span>
                  <span className="bt-dim bt-job__sub">
                    {r.repository}{' '}
                    <Link
                      className="bt-link"
                      to={`${href('run')}?run=${runKey(r.runId)}`}
                    >
                      {r.runId}
                    </Link>
                  </span>
                </>,
                <State key="s" tone={r.tone}>
                  {r.status}
                </State>,
                r.machine,
                r.start,
                r.why ? (
                  <span key="w" className="bt-why">
                    <button
                      type="button"
                      className="bt-pill bt-pill--q"
                      aria-expanded={open === r.id}
                      aria-label={j.why}
                      onClick={() => setOpen((v) => (v === r.id ? null : r.id))}
                    >
                      ?
                    </button>
                    <span className={open === r.id ? undefined : 'bt-why__short'}>
                      {r.why}
                    </span>
                  </span>
                ) : (
                  '·'
                ),
              ],
            }))}
          />
        )}
      </Tile>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool setup

function Tick({
  id,
  on,
  locked,
  onToggle,
  children,
}: {
  id: string;
  on: boolean;
  locked: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className="bt-check bt-check--row"
      htmlFor={id}
      data-locked={locked ? 'true' : undefined}
    >
      <input id={id} type="checkbox" checked={on} disabled={locked} onChange={onToggle} />
      <span>{children}</span>
    </label>
  );
}

function RepositoriesScreen(p: P) {
  const { data, ui, href } = p;
  const r = data.repoSetup;
  const c = copyOf(p);
  const [sel, setSel] = useState<readonly string[]>([]);
  const toggle = (id: string) =>
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const needs = r.groups.find((g) => g.id === 'needs-you');
  const lead =
    needs && needs.rows.length > 0 ? needs : r.groups.find((g) => g.id === 'using');
  const order = ['needs-you', 'using', 'not-using'];
  return (
    <div className="bt-grid" data-side="true">
      <div className="bt-side">
        <Tile w="w12" o={5} title={r.note.text} glyph="◇" fill="note" copy={c} bare>
          <p className="bt-lead">{r.note.text}</p>
          <button type="button" className="bt-pill">
            {r.note.action}
          </button>
        </Tile>
        <Tile
          w="w6"
          o={9}
          title={r.githubApp.title}
          glyph="◇"
          cli={r.githubApp.cli}
          copy={c}
        >
          <dl className="bt-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="bt-dots" aria-hidden="true" />
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Tile>
        <Tile w="w6" o={10} title={r.switchPane.title} glyph="◇" copy={c}>
          <p>{r.switchPane.text}</p>
          <button type="button" className="bt-btn">
            {r.switchPane.button}
          </button>
        </Tile>
      </div>
      {r.tiles.map((t, i) => (
        <NumTile key={t.id} tile={t} href={href} w="w3" o={1 + i} />
      ))}
      {order.map((gid, gi) => {
        const g = r.groups.find((x) => x.id === gid);
        if (!g || (g.rows.length === 0 && g.id === 'needs-you')) return null;
        const isLead = g === lead;
        const glyph = g.id === 'needs-you' ? '◷' : g.id === 'using' ? '✓' : '○';
        return (
          <Tile
            key={g.id}
            w={g.id === 'using' && !(needs && needs.rows.length) ? 'w12' : 'w6'}
            o={6 + gi}
            title={g.section.title}
            glyph={glyph}
            count={g.section.count}
            fill={g.id === 'needs-you' ? 'waiting' : isLead ? 'lead' : undefined}
            cli={g.section.cli}
            copy={c}
            headEnd={
              g.action ? (
                <button
                  type="button"
                  className="bt-pill"
                  aria-disabled="true"
                  title={g.action.locked ?? undefined}
                >
                  {g.action.label}
                </button>
              ) : null
            }
          >
            {g.rows.length === 0 ? (
              <p className="bt-dim">{g.empty}</p>
            ) : (
              <ul className="bt-rows bt-rows--ticks">
                {g.rows.map((row) => (
                  <li key={row.id} className="bt-tickrow">
                    <Tick
                      id={`bt-tick-${row.id}`}
                      on={sel.includes(row.id)}
                      locked={row.locked !== null}
                      onToggle={() => toggle(row.id)}
                    >
                      {row.name}
                    </Tick>
                    {row.aside ? (
                      <span className="bt-dim bt-aside">{row.aside}</span>
                    ) : null}
                    {row.locked ? <span className="bt-dim">{row.locked}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </Tile>
        );
      })}
      {sel.length > 0 ? (
        <div className="bt-savebar" role="group" aria-label={r.actionBar.selected}>
          <span>
            {r.actionBar.selected} <strong>{sel.length}</strong>
          </span>
          <span className="bt-savebar__btns">
            <button
              type="button"
              className="bt-btn bt-btn--quiet"
              onClick={() => setSel([])}
            >
              {ui.actions.turnOff}
            </button>
            <button
              type="button"
              className="bt-btn bt-btn--accent"
              onClick={() => setSel([])}
            >
              {ui.actions.turnOn}
            </button>
          </span>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

function SuggestionsScreen(p: P) {
  const { data, ui } = p;
  const s = data.suggestions;
  const c = copyOf(p);
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [repo, setRepo] = useState(s.projects.chips.find((x) => x.current)?.id ?? 'all');
  const [asTable, setAsTable] = useState(false);
  const chip = s.projects.chips.find((x) => x.id === repo);
  const rows = s.rows.filter(
    (r) => repo === 'all' || !chip || r.repository === chip.label,
  );
  const sureLabel = s.columns[2]?.label ?? '';
  const savesLabel = s.columns[3]?.label ?? '';
  const whoLabel = s.columns[4]?.label ?? '';
  return (
    <div className="bt-grid" data-side="true">
      <div className="bt-side">
        <Tile w="w4" o={1} title={s.views.label} copy={c} bare>
          <Pills
            label={s.views.label}
            items={s.views.options}
            current={view}
            onPick={setView}
          />
          <button
            type="button"
            className="bt-pill"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
          >
            {ui.steps.view.table}
          </button>
        </Tile>
        <Tile w="w8" o={2} title={s.projects.label} copy={c} bare>
          <Pills
            label={s.projects.label}
            items={s.projects.chips}
            current={repo}
            onPick={setRepo}
          />
        </Tile>
      </div>
      {rows.length === 0 ? (
        <Tile w="w12" o={3} title={s.section.title} copy={c}>
          <p className="bt-dim">{s.empty}</p>
        </Tile>
      ) : asTable ? (
        <Tile
          w="w12"
          o={3}
          lead
          title={s.section.title}
          glyph="▸"
          count={rows.length}
          cli={s.section.cli}
          copy={c}
        >
          <List
            caption={s.caption}
            columns={s.columns}
            rows={rows.map((r) => ({
              id: r.id,
              cells: [
                r.rank,
                <>
                  <strong>{r.title}</strong>
                  <span className="bt-dim">
                    {' '}
                    {r.fixLabel} {r.fix}
                  </span>
                </>,
                r.sure,
                r.saves,
                r.who,
              ],
            }))}
          />
        </Tile>
      ) : (
        rows.map((r, i) => (
          <Tile
            key={r.id}
            id={i === 0 ? 'sg-first' : `sg-${r.id}`}
            w={i === 0 ? 'w8' : 'w4'}
            o={3 + i}
            rows={i === 0 ? 2 : undefined}
            lead={i === 0}
            title={`${r.rank}`}
            glyph="◇"
            copy={c}
            className={i === 0 ? 'bt-sug bt-sug--lead' : 'bt-sug'}
            headEnd={<span className="bt-dim bt-sug__repo">{r.repository}</span>}
          >
            <h3 className="bt-sug__title">{r.title}</h3>
            <p>
              <span className="bt-dim">{r.fixLabel}</span> {r.fix}
            </p>
            <dl className="bt-sug__facts">
              <div>
                <dt>{sureLabel}</dt>
                <dd>{r.sure}</dd>
              </div>
              <div>
                <dt>{savesLabel}</dt>
                <dd className="bt-sug__saves">{r.saves}</dd>
              </div>
              <div>
                <dt>{whoLabel}</dt>
                <dd>{r.who}</dd>
              </div>
            </dl>
          </Tile>
        ))
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

function AddMachine(p: P) {
  const { data, ui, href, wizardHref, wizardState } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const c = copyOf(p);
  const [system, setSystem] = useState<string>(w.systems[0]?.id ?? 'linux');
  const [how, setHow] = useState<string>(w.methods[0]?.id ?? 'copy');
  const failed = wizardState === 'failed';
  const running = wizardState === 'running';
  const done = wizardState === 'done';
  const command =
    w.joinCommand[system as keyof typeof w.joinCommand] ?? w.joinCommand.linux;
  const step = w.steps[st.current];
  const glyphOf = (i: number) =>
    i < st.current || done
      ? '✓'
      : i === st.current
        ? failed
          ? '✗'
          : running
            ? '▸'
            : String(i + 1)
        : String(i + 1);
  const progress = (
    <ol className="bt-progress">
      {st.progress.map((q) => (
        <li key={q.name} data-s={q.status}>
          <span aria-hidden="true">
            {q.status === 'done'
              ? '✓'
              : q.status === 'active'
                ? '▸'
                : q.status === 'failed'
                  ? '✗'
                  : '·'}
          </span>{' '}
          {q.name}
          {q.status === 'active' ? (
            <span className="bt-caret" aria-hidden="true">
              ▍
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
  const choices = (
    <div className="bt-wiz">
      <fieldset className="bt-choice bt-choice--tiles">
        <legend>{w2.system}</legend>
        {w.systems.map((s) => (
          <label
            key={s.id}
            className="bt-choicetile"
            data-on={system === s.id ? 'true' : undefined}
          >
            <input
              type="radio"
              name="bt-system"
              checked={system === s.id}
              onChange={() => setSystem(s.id)}
            />
            <span aria-hidden="true">{system === s.id ? '◉' : '○'}</span> {s.label}
          </label>
        ))}
      </fieldset>
      <fieldset className="bt-choice bt-choice--tiles">
        <legend>{w2.how}</legend>
        {w.methods.map((m) => (
          <label
            key={m.id}
            className="bt-choicetile"
            data-on={how === m.id ? 'true' : undefined}
          >
            <input
              type="radio"
              name="bt-how"
              checked={how === m.id}
              onChange={() => setHow(m.id)}
            />
            <span aria-hidden="true">{how === m.id ? '◉' : '○'}</span> {m.label}
          </label>
        ))}
      </fieldset>
      <p className="bt-dim">{w2.nothingChanged}</p>
    </div>
  );
  return (
    <div className="bt-grid" data-side="true">
      <nav className="bt-steps" aria-label={w2.steps} data-wiz="true">
        <ol>
          {w.steps.map((s, i) => {
            const isDone = i < st.current || done;
            const cur = i === st.current;
            const fill = cur
              ? failed
                ? 'problem'
                : done
                  ? 'ok'
                  : 'lead'
              : isDone
                ? 'ok'
                : undefined;
            return (
              <li
                key={s.id}
                className="bt-step"
                data-cur={cur ? 'true' : undefined}
                data-fill={fill}
                aria-current={cur ? 'step' : undefined}
                aria-disabled={!cur && !isDone ? 'true' : undefined}
              >
                <span className="bt-step__n" aria-hidden="true">
                  {glyphOf(i)}
                </span>
                <span className="bt-step__name">{s.name}</span>
                {cur ? <span className="bt-step__line">{s.line}</span> : null}
              </li>
            );
          })}
        </ol>
      </nav>
      {st.current <= 1 ? (
        <Tile w="w8" o={2} title={step?.name ?? ''} glyph="▸" fill="lead" copy={c}>
          {choices}
        </Tile>
      ) : null}
      {st.current === 3 ? (
        <Tile
          w="w8"
          o={2}
          lead
          title={w2.live}
          glyph={failed ? '✗' : '▸'}
          fill={failed ? 'problem' : 'lead'}
          copy={c}
        >
          {progress}
          <p className="bt-lead">{st.line}</p>
          {failed ? <p className="bt-dim">{w2.nothingChanged}</p> : null}
          {st.stop ? (
            <button type="button" className="bt-btn bt-btn--quiet bt-stop">
              {st.stop}
            </button>
          ) : null}
        </Tile>
      ) : null}
      {done ? (
        <Tile w="w8" o={2} title={step?.name ?? ''} glyph="✓" fill="ok" copy={c}>
          <p className="bt-lead">{st.line}</p>
          {progress}
        </Tile>
      ) : null}
      <div className="bt-side">
        {st.current <= 1 || st.current === 3 ? (
          <Tile w="w4" o={3} title={w2.oneTimeCode} glyph="◇" copy={c}>
            <p className="bt-code">{w.oneTimeCode}</p>
            <p className="bt-dim">{w.codeLine}</p>
          </Tile>
        ) : null}
        {st.current === 3 ? (
          <Tile w="w4" o={4} title={w2.command} glyph="❯" copy={c}>
            <p className="bt-cmd">
              <span className="bt-prompt" aria-hidden="true">
                ❯
              </span>{' '}
              {command}
            </p>
            <button
              type="button"
              className="bt-pill"
              onClick={() =>
                void navigator.clipboard?.writeText(command).catch(() => undefined)
              }
            >
              {ui.actions.copy}
            </button>
          </Tile>
        ) : null}
        <nav
          className="bt-tile bt-quiet"
          data-w="w4"
          data-o="6"
          data-tile
          tabIndex={-1}
          aria-label={w2.stateLabel}
        >
          <p className="bt-dim">{w2.stateLabel}</p>
          <ul className="bt-states">
            {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
              <li key={k}>
                <Link
                  className="bt-pill"
                  to={wizardHref(k)}
                  aria-current={k === wizardState ? 'true' : undefined}
                >
                  {w.states[k].label}
                </Link>
              </li>
            ))}
          </ul>
          <Link className="bt-link" to={href('machines')}>
            {ui.actions.back}
          </Link>
        </nav>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- run, runner

function RunScreen(p: P) {
  const [q] = useSearchParams();
  const c = copyOf(p);
  return (
    <div className="bt-grid" data-side="none">
      <Tile
        w="w12"
        o={1}
        lead
        title={p.ui.screens.run}
        glyph="▸"
        copy={c}
        className="bt-tile--part bt-tile--board"
      >
        <StepBoard
          env={p}
          scope="run"
          subject={q.get('run') ?? undefined}
          id="bt-board-run"
        />
      </Tile>
    </div>
  );
}

function RunnerScreen(p: P) {
  const [q] = useSearchParams();
  const c = copyOf(p);
  const runnerId = q.get('runner') ?? undefined;
  const runner = p.data.runners.find((r) => r.id === runnerId);
  const machineId = runner?.machineId ?? runnerId?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  const machine = p.data.machines.find((m) => m.id === machineId);
  const ui = p.ui;
  return (
    <div className="bt-grid" data-side="none">
      <PartsLive env={p}>
        <Tile
          w="w12"
          o={1}
          lead
          title={runner?.name ?? ui.screens.runner}
          glyph="▸"
          copy={c}
          className="bt-tile--part bt-tile--board"
        >
          <StepBoard env={p} scope="runner" subject={runnerId} id="bt-board-runner" />
        </Tile>
        {runner ? (
          <Tile w="w12" o={2} title={ui.columns.runner} glyph="◇" copy={c}>
            <ul className="bt-pairs">
              <li>
                <span className="bt-dim">{ui.columns.kind}</span>{' '}
                {ui.persistence[runner.persistence]}
              </li>
              <li>
                <span className="bt-dim">{ui.columns.backend}</span>{' '}
                {ui.backend[runner.backend]}
              </li>
              <li>
                <span className="bt-dim">{ui.columns.system}</span> {ui.os[runner.os]}
              </li>
              <li>
                <span className="bt-dim">{ui.columns.labels}</span>{' '}
                {runner.labels.join(' ')}
              </li>
              <li>
                <State tone={runner.online ? 'ok' : 'off'}>
                  {runner.online ? ui.machineState.online : ui.machineState.offline}
                </State>
              </li>
            </ul>
          </Tile>
        ) : null}
        <Tile
          w="w12"
          o={3}
          title={machine?.name ?? ui.screens.machine}
          glyph="◇"
          copy={c}
          className="bt-tile--part bt-tile--board"
        >
          <StepBoard
            env={p}
            scope="machine"
            subject={machineId}
            id="bt-board-machine"
            headingLevel={3}
          />
        </Tile>
      </PartsLive>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- settings > ux

/** A miniature of a layout, drawn with the theme in force. It is decoration: the card's name says what it is. */
function Preview({ slug }: { slug: string }) {
  if (slug === 'bento')
    return (
      <span className="bt-pv" data-pv="bento" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    );
  if (slug === 'zen')
    return (
      <span className="bt-pv" data-pv="zen" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    );
  return (
    <span className="bt-pv" data-pv="plain" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

const swatch = (set: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-bg': set['bg-0'],
    '--sw-text': set.text,
    '--sw-accent': set.accent,
    '--sw-ok': set.ok,
    '--sw-problem': set.problem,
  }) as CSSProperties;

function Ux(p: P) {
  const { data, ui } = p;
  const u = data.ux;
  const c = copyOf(p);
  const prefs = usePrefs();
  const { mode } = useMode();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = useMemo(
    () => [
      {
        id: DEFAULT_THEME,
        name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
        set: own?.theme ?? THEMES[0]!.set,
      },
      ...THEMES,
    ],
    [own, ui.review.themeDefaultSuffix],
  );
  const stepIdx = TEXT_SIZE_STEPS.indexOf(
    prefs.textSize as (typeof TEXT_SIZE_STEPS)[number],
  );
  const setStep = (d: number) => {
    const n =
      TEXT_SIZE_STEPS[Math.max(0, Math.min(TEXT_SIZE_STEPS.length - 1, stepIdx + d))];
    if (n !== undefined) prefs.setTextSize(n);
  };
  return (
    <div className="bt-grid" data-side="true">
      <div className="bt-side">
        <Tile w="w4" o={3} title={u.graphs.label} glyph="▰" copy={c}>
          <Pills
            label={u.graphs.label}
            items={u.graphs.choices.map((x) => ({ id: x.value, label: x.label }))}
            current={prefs.graphs}
            onPick={(v) => prefs.setGraphs(v === 'dotted' ? 'dotted' : 'blocks')}
          />
          <div className="bt-sample" aria-hidden="true">
            <span className="bt-segs" data-role="accent">
              <i data-on="true" />
              <i data-on="true" />
              <i data-on="true" />
              <i />
              <i />
            </span>
          </div>
          <p className="bt-dim">{u.graphs.help}</p>
        </Tile>
        <Tile w="w4" o={4} title={u.textSize.label} glyph="Aa" copy={c}>
          <div className="bt-stepper" role="group" aria-label={u.textSize.label}>
            <button
              type="button"
              className="bt-pill"
              disabled={stepIdx <= 0}
              onClick={() => setStep(-1)}
            >
              −
            </button>
            <span className="bt-stepper__v">{prefs.textSize}%</span>
            <button
              type="button"
              className="bt-pill"
              disabled={stepIdx >= TEXT_SIZE_STEPS.length - 1}
              onClick={() => setStep(1)}
            >
              +
            </button>
          </div>
          <p className="bt-dim">{u.textSize.help}</p>
        </Tile>
        <Tile w="w4" o={5} title={u.mode.label} glyph="◐" copy={c}>
          <Pills
            label={u.mode.label}
            items={u.mode.choices.map((x) => ({ id: x.value, label: x.label }))}
            current={prefs.modeChoice}
            onPick={(v) =>
              prefs.setModeChoice(
                v === 'light' ? 'light' : v === 'system' ? 'system' : 'dark',
              )
            }
          />
          <p className="bt-dim">{u.mode.help}</p>
        </Tile>
      </div>
      <Tile
        w="w12"
        o={1}
        lead
        id="bt-ux-layout"
        title={u.layout.title}
        glyph="▸"
        copy={c}
      >
        <p className="bt-dim bt-measure">{u.layout.help}</p>
        <ul className="bt-cards">
          {data.layouts.map((l) => {
            const cur = l.slug === prefs.layout;
            return (
              <li key={l.slug} data-cur={cur ? 'true' : undefined}>
                <button
                  type="button"
                  className="bt-card"
                  aria-pressed={cur}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview slug={l.slug} />
                  <span className="bt-card__name">
                    {cur ? '✓ ' : ''}
                    {l.name}
                    {cur ? ` (${u.current})` : ''}
                  </span>
                  <span className="bt-card__text">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Tile>
      <Tile w="w12" o={2} id="bt-ux-theme" title={u.theme.title} glyph="◐" copy={c}>
        <p className="bt-dim bt-measure">{u.theme.help}</p>
        <ul className="bt-themes">
          {themes.map((t) => {
            const cur = prefs.theme === t.id;
            return (
              <li key={t.id} className="bt-theme" data-cur={cur ? 'true' : undefined}>
                <span className="bt-theme__name">
                  {cur ? '✓ ' : ''}
                  {t.name}
                </span>
                <span className="bt-theme__wells">
                  {(['dark', 'light'] as const).map((side) => {
                    const on = cur && mode === side;
                    return (
                      <label
                        key={side}
                        className="bt-well"
                        data-on={on ? 'true' : undefined}
                        style={swatch(t.set[side])}
                      >
                        <input
                          type="radio"
                          name="bt-theme"
                          checked={on}
                          onChange={() => {
                            prefs.setTheme(t.id);
                            prefs.setModeChoice(side);
                          }}
                        />
                        <span className="bt-well__word">{u.sides[side]}</span>
                        <span className="bt-well__dots" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                      </label>
                    );
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      </Tile>
    </div>
  );
}

export const BENTO_SCREENS: Record<P['screen'], (p: P) => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
  ux: Ux,
  run: RunScreen,
  runner: RunnerScreen,
};

export type { Tone };
