// Broadsheet: Overview (the front page), Setup > Machines (the register) and the one machine (a feature with contents).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  Block,
  Machine,
  MachineSection,
  Timeline,
  TimelineSpan,
  Tone,
} from '../../data.ts';
import { PartsLive, StepBoard, type PartEnv } from '../../parts/index.ts';
import {
  Bar,
  Chips,
  GLYPH,
  Leader,
  PageHead,
  Pl,
  Status,
  Story,
  Table,
  kickerTitle,
  useCols,
  useNarrow,
  type P,
} from './common.tsx';

/** The tone, glyph and word of a machine. */
export function machineState(p: P, m: Machine | undefined, word: string | null) {
  const tone: Tone = !m
    ? 'off'
    : m.state === 'offline'
      ? 'off'
      : m.overBudget
        ? 'problem'
        : m.state === 'drained'
          ? 'warn'
          : 'ok';
  const glyph = m?.state === 'drained' ? '⊘' : GLYPH[tone];
  const text = word ?? (m ? p.ui.machineState[m.state] : '');
  return { tone, glyph, text };
}

export const envOf = (p: P): PartEnv => p;

// ---------------------------------------------------------------------------------------------- timeline

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Chart({ t, p }: { t: Timeline; p: P }) {
  const narrow = useNarrow(600);
  const [table, setTable] = useState(narrow);
  useEffect(() => setTable(narrow), [narrow]);
  const at = {
    '--atn': Math.max(0, Math.min(1, t.nowMinute / t.windowMinutes)),
  } as React.CSSProperties;
  return (
    <Story
      id="bs-timeline"
      kicker={t.section.title}
      cli={t.section.cli}
      className="bs-all"
      right={
        <button
          type="button"
          className="bs-link"
          aria-pressed={table}
          onClick={() => setTable((v) => !v)}
        >
          {t.showAsTable}
        </button>
      }
    >
      {table ? (
        <Table
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      ) : (
        <div className="bs-tl" role="img" aria-label={t.label}>
          <div className="bs-tl__axis">
            {t.ticks.map((x) => (
              <span
                key={x.minute}
                style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
              >
                {x.label}
              </span>
            ))}
          </div>
          <div className="bs-tl__rows">
            {t.machines.map((m) => (
              <div key={m.machineId}>
                <p className="bs-tl__m">{m.name}</p>
                {[...m.slots, m.waiting].map((slot) => (
                  <div key={slot.id} className="bs-tl__row">
                    <span>{slot.label}</span>
                    <span className="bs-tl__track">
                      {slot.spans.map((s: TimelineSpan) => {
                        const end =
                          s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
                        return (
                          <span
                            key={s.id}
                            className="bs-tl__span"
                            data-state={s.kind === 'forecast' ? 'forecast' : s.state}
                            title={`${s.glyph} ${s.label}`}
                            style={
                              {
                                '--from': pct(s.start, t),
                                '--len': pct(Math.max(end - s.start, 2), t),
                              } as React.CSSProperties
                            }
                          />
                        );
                      })}
                    </span>
                  </div>
                ))}
              </div>
            ))}
            <div className="bs-tl__now" style={at} aria-hidden="true" />
          </div>
        </div>
      )}
      <p className="bs-tl__legend">
        {t.legendTitle}:{' '}
        {t.legend.map((l) => (
          <span key={l.state}>
            {l.glyph} {l.word}
          </span>
        ))}
      </p>
      <p className="bs-s2 bs-muted">{t.nowLabel}</p>
      {p ? null : null}
    </Story>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview(p: P) {
  const { data, ui, href } = p;
  const o = data.overview;
  const lead = data.needsYou[0];
  const total = data.needsYou.length;
  const leadHref = lead ? href(lead.screen) : null;
  const briefs = [
    ...data.needsYou.slice(1).map((n) => ({
      id: n.id,
      sev: 'needs-you' as const,
      title: n.text,
      text: null as string | null,
      action: n.action,
      to: href(n.screen),
    })),
    ...data.findings
      .filter((f) => !data.needsYou.some((n) => n.text.startsWith(f.title)))
      .map((f) => ({
        id: f.id,
        sev: f.severity,
        title: f.title,
        text: f.text,
        action: f.fix,
        to: href(
          f.scope?.startsWith('m-')
            ? 'machines'
            : f.scope?.startsWith('r-')
              ? 'repositories'
              : 'pool',
        ),
      })),
  ].sort(
    (a, b) =>
      ['problem', 'needs-you', 'note'].indexOf(a.sev) -
      ['problem', 'needs-you', 'note'].indexOf(b.sev),
  );
  const sevGlyph = { problem: '✕', 'needs-you': '◷', note: '●' } as const;
  return (
    <div className="bs-page">
      <Story
        id="lead"
        className="bs-lead-col"
        kicker={`${ui.sections.needsYou} · ${total}`}
        state={lead ? 'needs-you' : undefined}
        glyph={lead ? '◷' : undefined}
        headline={
          <>
            <h3 className="bs-head bs-head--banner" aria-live="polite">
              {lead ? (
                <Link to={leadHref!}>{lead.text}</Link>
              ) : (
                <>✓ {ui.empty.needsYou}</>
              )}
            </h3>
            {lead ? null : <p className="bs-deck">{p.nav.header.status}</p>}
            {lead && leadHref ? (
              <p>
                <Link className="bs-btn bs-btn--primary bs-btn--block" to={leadHref}>
                  {lead.action}
                </Link>
              </p>
            ) : null}
          </>
        }
      >
        {briefs.length > 0 ? (
          <div className="bs-briefs">
            {briefs.map((b) => (
              <article key={b.id} className="bs-brief">
                <span className="bs-slug" data-tone={b.sev}>
                  <span aria-hidden="true">{sevGlyph[b.sev]}</span> {ui.severity[b.sev]}
                </span>
                <h3>{b.title}</h3>
                {b.text ? <p>{b.text}</p> : null}
                <Link className="bs-link" to={b.to}>
                  {b.action} ›
                </Link>
              </article>
            ))}
          </div>
        ) : null}
      </Story>

      <Story id="numbers" className="bs-num-col bs-ruled" kicker={ui.sections.pool}>
        {o.countTiles.map((t) => (
          <Leader
            key={t.id}
            k={t.label}
            v={t.value}
            figure
            to={t.link?.screen ? href(t.link.screen) : null}
          />
        ))}
        <div className="bs-thick bs-mt8" />
        {o.savingsTiles.map((t) => (
          <div key={t.id}>
            <Leader
              k={t.label}
              v={`${t.value}${t.unit ? ` ${t.unit}` : ''}`}
              figure
              to={t.link?.screen ? href(t.link.screen) : null}
            />
            {t.note ? <p className="bs-s2 bs-muted">{t.note}</p> : null}
          </div>
        ))}
      </Story>

      <PartsLive env={envOf(p)}>
        <section className="bs-all bs-story" aria-label={ui.steps.title}>
          <div className="bs-part">
            <StepBoard env={envOf(p)} scope="overview" id="bs-board-overview" />
          </div>
        </section>
      </PartsLive>

      <Story
        id="machines"
        className="bs-all"
        kicker={kickerTitle(o.machines)}
        cli={o.machines.cli}
      >
        {o.machines.cards.length === 0 ? (
          <p className="bs-empty">
            {o.machines.empty} <Pl item={o.machines.addLink} props={p} />
          </p>
        ) : (
          <div className="bs-stand">
            {o.machines.cards.map((c) => {
              const m = data.machines.find((x) => x.id === c.machineId);
              const st = machineState(p, m, c.status);
              return (
                <div
                  key={c.machineId}
                  className="bs-stand__row"
                  data-state={st.tone === 'problem' ? 'problem' : undefined}
                >
                  <span className="bs-name" data-off={m?.state === 'offline'}>
                    {c.title}
                  </span>
                  <Status tone={st.tone}>
                    {st.glyph === '⊘' ? `⊘ ${st.text}` : st.text}
                  </Status>
                  <Bar
                    meter={c.cpu}
                    tone={st.tone === 'problem' ? 'problem' : undefined}
                  />
                  <Bar meter={c.memory} />
                  <span className="bs-muted">{c.running}</span>
                  <Pl item={c.link} props={p} />
                </div>
              );
            })}
          </div>
        )}
      </Story>

      <Story
        id="best"
        className="bs-w1"
        kicker={kickerTitle(o.bestNext)}
        cli={o.bestNext.cli}
        headline={<h3 className="bs-head bs-head--s">{o.bestNext.line}</h3>}
      >
        <p className="bs-deck">{o.bestNext.saves}</p>
        <Pl item={o.bestNext.link} props={p} />
      </Story>

      <Story
        id="next"
        className="bs-w1 bs-ruled"
        kicker={kickerTitle(o.nextToStart)}
        cli={o.nextToStart.cli}
      >
        {o.nextToStart.rows.length === 0 ? (
          <p className="bs-empty">{o.nextToStart.empty}</p>
        ) : (
          o.nextToStart.rows.map((r) => (
            <div key={r.id} className="bs-brief">
              <Status tone={r.tone}>
                <code>{r.job}</code>
              </Status>
              <p className="bs-s2 bs-muted">
                {r.status} · {r.when}
              </p>
            </div>
          ))
        )}
        <Pl item={o.nextToStart.link} props={p} />
      </Story>

      <Story
        id="routing"
        className="bs-w2 bs-ruled"
        kicker={kickerTitle(o.routing)}
        cli={o.routing.cli}
      >
        {o.routing.labels.length === 0 ? (
          <p className="bs-empty">{o.routing.empty}</p>
        ) : (
          <p>
            {o.routing.labels.map((l) => (
              <span key={l} className="bs-label">
                {l}
              </span>
            ))}
          </p>
        )}
        <Pl item={o.routing.link} props={p} />
      </Story>

      <Chart t={o.timeline} p={p} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machines

export function Machines(p: P) {
  const { data } = p;
  const m = data.machinesList;
  const head = data.pages.machines;
  const [q, setQ] = useState('');
  const rows = m.rows.filter((r) =>
    r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const primary = m.primary.screen ? (
    <Link className="bs-btn bs-btn--primary bs-btn--block" to={p.href(m.primary.screen)}>
      {m.primary.label}
    </Link>
  ) : null;
  return (
    <div className="bs-page">
      <PageHead title={head.title} lead={head.lead} cli={null} />
      <Story
        id="machines"
        className="bs-all"
        kicker={kickerTitle(m.section)}
        cli={m.section.cli}
        right={<span className="bs-desktoponly">{primary}</span>}
      >
        <div className="bs-tools">
          <label className="bs-input">
            <span aria-hidden="true">/</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={m.search}
              aria-label={m.search}
            />
          </label>
          <Chips label={m.chips.label} chips={m.chips.chips} />
          <span className="bs-tools__r bs-muted">{m.countText}</span>
        </div>
        {rows.length === 0 ? (
          <p className="bs-empty">{m.empty}</p>
        ) : (
          <Table
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => rows[i]!.id}
            rows={rows.map((r) => {
              const mc = data.machines.find((x) => x.id === r.id);
              const st = machineState(p, mc, null);
              return [
                <Link key="n" className="bs-name" to={p.href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                <div key="p" className="bs-bars">
                  <Bar meter={r.poolCpu} />
                  <Bar meter={r.poolMemory} />
                  <span className="bs-s2 bs-muted">{r.pool}</span>
                </div>,
                r.budget,
                <Status key="s" tone={st.tone}>
                  {r.state}
                </Status>,
                <Pl key="a" item={r.action} props={p} />,
              ];
            })}
          />
        )}
        <div className="bs-phoneonly bs-mt16">{primary}</div>
      </Story>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machine

function Field({ b }: { b: Extract<Block, { kind: 'field' }> }) {
  const [v, setV] = useState(b.value);
  const num = parseFloat(v);
  const hasBar = /pool|cpu|memory/i.test(b.label) || b.unit !== null;
  const meter = {
    label: '',
    text: v,
    percent: Number.isFinite(num) ? Math.min(100, num) : null,
  };
  return (
    <div className="bs-field">
      <label>
        <span>{b.label}</span>
        <span className="bs-field__row">
          <input value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" />
          {b.unit ? <span className="bs-muted">{b.unit}</span> : null}
        </span>
      </label>
      {b.help ? <span className="bs-s2 bs-muted">{b.help}</span> : null}
      {hasBar && meter.percent !== null ? <Bar meter={{ ...meter, text: '' }} /> : null}
    </div>
  );
}

function BlockView({ b, flow, narrow }: { b: Block; flow: number; narrow: boolean }) {
  switch (b.kind) {
    case 'facts':
      return (
        <div>
          {b.rows.map(([k, v]) => (
            <Leader key={k} k={k} v={v} />
          ))}
        </div>
      );
    case 'text':
      return <p className={`bs-body ${b.muted ? 'bs-muted' : ''}`}>{b.text}</p>;
    case 'tiles':
      return (
        <div className="bs-figs">
          {b.tiles.map((t) => (
            <div key={t.id}>
              <p className="bs-s2 bs-upper">{t.label}</p>
              <p className="bs-figure">
                {t.value}
                {t.unit ? ` ${t.unit}` : ''}
              </p>
              {t.note ? <p className="bs-s2 bs-muted">{t.note}</p> : null}
            </div>
          ))}
        </div>
      );
    case 'table': {
      const rows = b.rows;
      const rk = (i: number) => `${b.caption}-${i}`;
      if (rows.length > 10 && narrow)
        return (
          <>
            <Table
              caption={b.caption}
              columns={b.columns}
              rowKey={rk}
              rows={rows.slice(0, 10).map((r) => [...r])}
            />
            <details className="bs-details">
              <summary aria-label={b.caption}>+{rows.length - 10}</summary>
              <Table
                caption={b.caption}
                columns={b.columns}
                rowKey={(i) => rk(i + 10)}
                rows={rows.slice(10).map((r) => [...r])}
              />
            </details>
          </>
        );
      if (rows.length > 10 && flow > 1) {
        const per = Math.ceil(rows.length / flow);
        return (
          <div
            className="bs-flow"
            style={{ '--bs-flowcols': flow } as React.CSSProperties}
          >
            {Array.from({ length: flow }, (_, c) =>
              rows.slice(c * per, (c + 1) * per),
            ).map((chunk, c) => (
              <Table
                key={c}
                caption={b.caption}
                columns={b.columns}
                rowKey={(i) => rk(i + c * per)}
                rows={chunk.map((r) => [...r])}
              />
            ))}
          </div>
        );
      }
      return (
        <Table
          caption={b.caption}
          columns={b.columns}
          rowKey={rk}
          rows={rows.map((r) => [...r])}
        />
      );
    }
    case 'choice':
      return <Choice b={b} />;
    case 'field':
      return <Field b={b} />;
    case 'switch':
      return <Switch b={b} />;
    case 'check':
      return <Check b={b} />;
    case 'button':
      return (
        <p>
          <button type="button" className={`bs-btn ${b.danger ? 'bs-btn--danger' : ''}`}>
            {b.label}
          </button>
        </p>
      );
  }
}

function Choice({ b }: { b: Extract<Block, { kind: 'choice' }> }) {
  const [sel, setSel] = useState(
    Math.max(
      0,
      b.options.findIndex((o) => o.selected),
    ),
  );
  return (
    <fieldset className="bs-fieldset">
      <legend className="bs-s2 bs-muted">{b.label}</legend>
      {b.options.map((o, i) => (
        <label key={o.label} className="bs-opt">
          <input
            type="radio"
            name={b.label}
            checked={sel === i}
            onChange={() => setSel(i)}
          />
          <span className="bs-mark" aria-hidden="true">
            {sel === i ? '(•)' : '( )'}
          </span>
          <span>
            {o.label}
            {o.help ? <span className="bs-s2 bs-muted bs-block">{o.help}</span> : null}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Switch({ b }: { b: Extract<Block, { kind: 'switch' }> }) {
  const [on, setOn] = useState(b.on);
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={b.label}
        className="bs-switch"
        onClick={() => setOn((v) => !v)}
      >
        <span data-on={on}>{b.label}</span>
      </button>
      <p className="bs-s2 bs-muted">{b.text}</p>
    </div>
  );
}

function Check({ b }: { b: Extract<Block, { kind: 'check' }> }) {
  const [on, setOn] = useState(b.checked);
  return (
    <label className="bs-opt">
      <input type="checkbox" checked={on} onChange={() => setOn((v) => !v)} />
      <span className="bs-mark" aria-hidden="true">
        {on ? '[x]' : '[ ]'}
      </span>
      <span>
        {b.label}
        {b.help ? <span className="bs-s2 bs-muted bs-block">{b.help}</span> : null}
      </span>
    </label>
  );
}

const PAIR = new Set(['facts', 'service', 'disk', 'backends']);

export function MachineScreen(p: P) {
  const { data, ui, nav } = p;
  const m = data.machinePage;
  const mc = data.machines.find((x) => x.id === m.machineId);
  const cols = useCols();
  const narrow = useNarrow(768);
  const [current, setCurrent] = useState(m.sections[0]?.id ?? '');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [gen, setGen] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = m.sections
      .map((s) => document.getElementById(`bs-sec-${s.id}`))
      .filter(Boolean) as HTMLElement[];
    if (els.length === 0 || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setCurrent(vis[0].target.id.replace('bs-sec-', ''));
      },
      { rootMargin: '0px 0px -70% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [m.sections]);
  const main = Math.max(1, cols === 6 ? 5 : cols - 1);
  const flow = Math.min(3, main);
  const sectionTitle = m.sections.find((s) => s.id === current)?.title ?? '';
  const toc = (
    <ol>
      {m.sections.map((s, i) => (
        <li key={s.id}>
          <a
            className="bs-tocitem"
            href={`#bs-sec-${s.id}`}
            aria-current={current === s.id ? 'true' : undefined}
          >
            <span aria-hidden="true">{current === s.id ? '▸' : ''}</span>
            <span className="bs-lead__k">{s.title}</span>
            <span className="bs-lead__dots" aria-hidden="true" />
            <span>{i + 1}</span>
          </a>
        </li>
      ))}
    </ol>
  );
  const sec = (s: MachineSection) => {
    const danger = s.blocks.some((b) => b.kind === 'button' && b.danger);
    const wide = s.id === 'uptime';
    const form =
      ['when', 'budget', 'pool'].some((k) => s.id.includes(k)) ||
      s.blocks.some((b) => b.kind === 'field' || b.kind === 'choice');
    const cls = wide ? 'bs-full' : PAIR.has(s.id) || !form ? '' : 'bs-w2f';
    return (
      <section
        key={s.id}
        id={`bs-sec-${s.id}`}
        className={`bs-story ${cls} ${danger ? 'bs-notice' : ''}`}
        aria-labelledby={`bs-h-${s.id}`}
        data-tone={danger ? 'problem' : undefined}
      >
        <div className="bs-kicker">
          <h2 id={`bs-h-${s.id}`}>
            {s.title}
            {s.blocks.find((b) => b.kind === 'table' && b.rows.length > 10)
              ? ` · ${(s.blocks.find((b) => b.kind === 'table') as Extract<Block, { kind: 'table' }>).rows.length}`
              : ''}
          </h2>
        </div>
        {s.blocks.map((b, i) => (
          <BlockView key={`${s.id}-${i}`} b={b} flow={flow} narrow={narrow} />
        ))}
      </section>
    );
  };
  const crumbs = nav.trail.length > 0 && (
    <ol className="bs-crumb">
      {nav.trail.map((c, i) => (
        <li key={`${c.label}-${i}`}>
          {c.href ? (
            <Link to={c.href}>{c.label}</Link>
          ) : (
            <span aria-current="page">{c.label}</span>
          )}
        </li>
      ))}
    </ol>
  );
  return (
    <div className="bs-page">
      <header className="bs-pagehead">
        <nav aria-label={ui.shell.youAreHere}>{crumbs}</nav>
        <div className="bs-tools">
          <h1 className="bs-head bs-h0">{mc?.name ?? data.pages.machine.title}</h1>
          <button type="button" className="bs-btn bs-tools__r">
            {m.stop}
          </button>
        </div>
        <p className="bs-deck">{m.hint}</p>
      </header>
      <div className="bs-mpage" ref={root}>
        <nav className="bs-toc-side" aria-label={mc?.name}>
          {toc}
        </nav>
        <nav className="bs-toc-inline" aria-label={mc?.name}>
          {toc}
        </nav>
        <details className="bs-toc-fold bs-details">
          <summary>{sectionTitle}</summary>
          <nav aria-label={mc?.name}>{toc}</nav>
        </details>
        <div
          key={gen}
          className="bs-mgrid"
          onChange={() => setDirty(true)}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('[role="switch"]')) setDirty(true);
          }}
        >
          {m.sections.map(sec)}
        </div>
      </div>
      <div className="bs-all">
        <div
          className="bs-notice bs-pinned"
          hidden={!dirty}
          role="region"
          aria-label={m.saveBar.unsaved}
        >
          <span>{m.saveBar.unsaved}</span>
          <span className="bs-pinned__btns">
            <button
              type="button"
              className="bs-btn"
              onClick={() => {
                setDirty(false);
                setGen((g) => g + 1);
              }}
            >
              {m.saveBar.cancel}
            </button>
            <button
              type="button"
              className="bs-btn bs-btn--primary"
              disabled={saving}
              onClick={() => {
                setSaving(true);
                window.setTimeout(() => {
                  setSaving(false);
                  setDirty(false);
                }, 700);
              }}
            >
              {saving ? (
                <>
                  {ui.broadsheet.saving}{' '}
                  <span className="bs-caret" aria-hidden="true">
                    ▌
                  </span>
                </>
              ) : (
                m.saveBar.save
              )}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
