// Overview (`/`): what needs you first, then the numbers, then where the jobs are, the machines and the chart.
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Timeline, TimelineSpan, TimelineState } from '../../data.ts';
import { PartsLive, StepBoard } from '../../parts/index.ts';
import type { Body } from './types.ts';
import {
  DataTable,
  Mark,
  Meter10,
  PageLinkText,
  Pane,
  TileRow,
  machineMark,
  type Role,
} from './kit.tsx';

const SPAN_ROLE: Record<TimelineState, Role> = {
  running: 'note',
  waiting_runner: 'waiting',
  waiting_room: 'waiting',
  reserved: 'waiting',
  forecast: 'text-2',
  no_runner_fits: 'problem',
  timer_ran_out: 'waiting',
  done: 'ok',
  failed: 'problem',
};

const VIEW = 180; // minutes shown at once

/** Width of one character of the 12 px mono label, plus the glyph, gap and padding. */
const CH = 7.5;

const spanEnd = (s: TimelineSpan, t: Timeline) =>
  Math.max(s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes), s.start + 2);

function SpanBar({
  s,
  t,
  from,
  track,
  before,
}: {
  s: TimelineSpan;
  t: Timeline;
  from: number;
  track: number;
  /** The spans of the same row drawn before this one. */
  before: readonly TimelineSpan[];
}) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  const a = Math.max(0, (s.start - from) / VIEW);
  const b = Math.min(1, (Math.max(end, s.start + 2) - from) / VIEW);
  if (b <= 0 || a >= 1) return null;
  // A label that does not fit its bar is left out; the title keeps it.
  const covered = before.some((o) => o.start < spanEnd(s, t) && spanEnd(o, t) > s.start);
  const fits = !covered && (b - a) * track >= (s.label.length + 3) * CH + 10;
  return (
    <span
      className="cl-span"
      data-role={SPAN_ROLE[s.state]}
      data-kind={s.kind}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': `${(a * 100).toFixed(2)}%`,
          '--len': `${((b - a) * 100).toFixed(2)}%`,
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
      {fits ? <> {s.label}</> : null}
    </span>
  );
}

/** The chart: at most 280 px; a machine with no span is one folded row; the buttons move the window. */
function JobsOverTime({
  t,
  noJobs,
  phone,
  n,
}: {
  t: Timeline;
  noJobs: string;
  phone: boolean;
  n: number;
}) {
  const auto = Math.max(0, Math.min(t.windowMinutes - VIEW, t.nowMinute - VIEW / 2));
  const [from, setFrom] = useState<number | null>(null);
  const [table, setTable] = useState<boolean | null>(null);
  const at = from ?? auto;
  const [track, setTrack] = useState(0);
  const watch = useRef<ResizeObserver | null>(null);
  const trackRef = useCallback((el: HTMLSpanElement | null) => {
    watch.current?.disconnect();
    watch.current = null;
    if (!el) return;
    setTrack(el.clientWidth);
    watch.current = new ResizeObserver(() => setTrack(el.clientWidth));
    watch.current.observe(el);
  }, []);
  // On a phone the chart stays closed until 'Show as table' is pressed.
  const asTable = table ?? false;
  const closed = phone && !asTable;
  const move = (d: number) =>
    setFrom(Math.max(0, Math.min(t.windowMinutes - VIEW, at + d * 60)));
  const pos = (m: number) => `${(((m - at) / VIEW) * 100).toFixed(2)}%`;
  const busy = t.machines.filter((m) =>
    [...m.slots, m.waiting].some((x) => x.spans.length > 0),
  );
  const idle = t.machines.filter((m) => !busy.includes(m));
  return (
    <Pane
      n={n}
      title={t.section.title}
      count={t.section.count}
      cli={t.section.cli}
      className="cl-chart-pane"
      actions={
        <span className="cl-tools">
          {asTable || closed ? null : (
            <>
              <button
                type="button"
                className="cl-btn cl-btn--sm"
                onClick={() => move(-1)}
                aria-label={t.scroll.left}
              >
                ◂
              </button>
              <button
                type="button"
                className="cl-btn cl-btn--sm"
                aria-pressed={from === null}
                onClick={() => setFrom(null)}
              >
                <span aria-hidden="true">{from === null ? '● ' : ''}</span>
                {t.scroll.auto}
              </button>
              <button
                type="button"
                className="cl-btn cl-btn--sm"
                onClick={() => move(1)}
                aria-label={t.scroll.right}
              >
                ▸
              </button>
            </>
          )}
          <button
            type="button"
            className="cl-btn cl-btn--sm"
            aria-pressed={asTable}
            onClick={() => setTable(!asTable)}
          >
            {t.showAsTable}
          </button>
        </span>
      }
    >
      {closed ? null : asTable ? (
        <DataTable
          caption={t.label}
          columns={t.columns}
          rows={t.rows.map((r) => ({
            key: r.id,
            cells: [r.slot, r.job, r.state, r.start, r.end],
          }))}
        />
      ) : (
        <div className="cl-chart" role="img" aria-label={t.label}>
          <div className="cl-chart__axis">
            {t.ticks
              .filter((x) => x.minute >= at && x.minute <= at + VIEW)
              .map((x) => (
                <span
                  key={x.minute}
                  style={{ '--at': pos(x.minute) } as React.CSSProperties}
                >
                  {x.label}
                </span>
              ))}
            {t.nowMinute >= at && t.nowMinute <= at + VIEW ? (
              <span
                className="cl-chart__now"
                style={{ '--at': pos(t.nowMinute) } as React.CSSProperties}
              >
                {t.nowLabel}
              </span>
            ) : null}
          </div>
          <div className="cl-chart__rows">
            {busy.map((m) => (
              <div key={m.machineId} className="cl-chart__m">
                {[...m.slots, m.waiting].map((slot) => (
                  <div key={slot.id} className="cl-chart__row">
                    <span className="cl-chart__label">{slot.label}</span>
                    <span className="cl-chart__track" ref={trackRef}>
                      {slot.spans.map((s, i) => (
                        <SpanBar
                          key={s.id}
                          s={s}
                          t={t}
                          from={at}
                          track={track}
                          before={slot.spans.slice(0, i)}
                        />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            ))}
            {idle.map((m) => (
              <p key={m.machineId} className="cl-chart__idle">
                <strong>{m.name}</strong> <span>{noJobs}</span>
              </p>
            ))}
          </div>
        </div>
      )}
      <p className="cl-legend">
        <span className="cl-legend__t">{t.legendTitle}</span>{' '}
        {t.legend.map((l) => (
          <span key={l.state} className="cl-legend__i" data-role={SPAN_ROLE[l.state]}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
    </Pane>
  );
}

export const Overview: Body = (p) => {
  const { data, ui, href, phone } = p;
  const o = data.overview;
  const needs = data.needsYou;
  const words = ui.machineState;
  return (
    <div className="cl-grid">
      <div className="cl-c12">
        {needs.length === 0 ? (
          <Pane
            n={1}
            title={ui.sections.needsYou}
            count={0}
            fold={{ summary: `✓ ${ui.empty.needsYou}` }}
          >
            <p className="cl-empty">
              <Mark role="ok" glyph="✓">
                {ui.empty.needsYou}
              </Mark>
            </p>
          </Pane>
        ) : (
          <Pane n={1} title={ui.sections.needsYou} count={needs.length} tone="waiting">
            <ul className="cl-rows">
              {needs.map((x) => (
                <li key={x.id} className="cl-needs">
                  <span className="cl-needs__t">
                    <span aria-hidden="true" data-role="waiting">
                      ◷
                    </span>{' '}
                    {x.text}
                  </span>
                  <Link className="cl-btn" to={href(x.screen)}>
                    {x.action}
                  </Link>
                </li>
              ))}
            </ul>
          </Pane>
        )}
      </div>
      <div className="cl-c12">
        <TileRow
          tiles={[...o.countTiles, ...o.savingsTiles]}
          href={href}
          className="cl-tiles--six"
        />
      </div>
      <div className="cl-c8">
        <PartsLive env={p}>
          <Pane n={2} title={ui.steps.title} className="cl-board-pane">
            <StepBoard env={p} scope="overview" id="cl-board-overview" headingLevel={3} />
          </Pane>
        </PartsLive>
      </div>
      <div className="cl-c4 cl-stack">
        <Pane
          n={3}
          title={o.bestNext.title}
          count={o.bestNext.count}
          cli={o.bestNext.cli}
        >
          <p className="cl-strong">{o.bestNext.line}</p>
          <p className="cl-dim">{o.bestNext.saves}</p>
          <p>
            <PageLinkText item={o.bestNext.link} href={href} />
          </p>
        </Pane>
        <Pane
          n={4}
          title={o.nextToStart.title}
          count={o.nextToStart.count}
          cli={o.nextToStart.cli}
        >
          {o.nextToStart.rows.length === 0 ? (
            <p className="cl-empty">{o.nextToStart.empty}</p>
          ) : (
            <ul className="cl-next">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <strong>{r.job}</strong>
                  <span>
                    <Mark
                      role={
                        r.tone === 'warn' ? 'waiting' : r.tone === 'ok' ? 'ok' : 'note'
                      }
                      glyph={r.tone === 'warn' ? '◷' : r.tone === 'ok' ? '✓' : '◔'}
                    >
                      {r.status}
                    </Mark>{' '}
                    <span className="cl-dim">{r.when}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkText item={o.nextToStart.link} href={href} />
          </p>
        </Pane>
        <Pane n={5} title={o.routing.title} count={o.routing.count} cli={o.routing.cli}>
          {o.routing.labels.length === 0 ? (
            <p className="cl-empty">{o.routing.empty}</p>
          ) : (
            <ul className="cl-chips">
              {o.routing.labels.map((l) => (
                <li key={l} className="cl-chip">
                  {l}
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkText item={o.routing.link} href={href} />
          </p>
        </Pane>
      </div>
      <div className="cl-c12">
        <Pane
          n={6}
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
        >
          {o.machines.cards.length === 0 ? (
            <p className="cl-empty">
              {o.machines.empty} <PageLinkText item={o.machines.addLink} href={href} />
            </p>
          ) : (
            <ul className="cl-cards">
              {o.machines.cards.map((c) => {
                const mk = c.status ? machineMark(c.status, words) : null;
                return (
                  <li key={c.machineId} className="cl-card">
                    <h3 className="cl-card__t">{c.title}</h3>
                    {c.status && mk ? (
                      <p>
                        <Mark role={mk.role} glyph={mk.glyph}>
                          {c.status}
                        </Mark>
                      </p>
                    ) : null}
                    <Meter10 m={c.cpu} short={ui.columns.cpu} />
                    <Meter10 m={c.memory} short={ui.columns.memory} />
                    {c.link.screen ? (
                      <p>
                        <PageLinkText item={c.link} href={href} />
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Pane>
      </div>
      <div className="cl-c12">
        <JobsOverTime t={o.timeline} noJobs={ui.graph.noJobs} phone={phone} n={7} />
      </div>
    </div>
  );
};
