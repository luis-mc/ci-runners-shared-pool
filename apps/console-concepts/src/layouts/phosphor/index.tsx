// Concept 03 "Phosphor" (round two): a single-colour CRT done with taste. One phosphor hue per mode in five
// brightness steps; state by brightness, inversion, glyph and word. Inverse-video title bars, box-drawing frames,
// block caret, block meters and a function-key legend. Every word comes from `ui` and the data.
import './style.css';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type {
  Block,
  Chip,
  Column,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Timeline,
  TimelineSpan,
  Tone,
} from '../../data.ts';
import type { AppScreenId, LayoutProps } from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';

type P = LayoutProps;

const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

const CELLS = 24;

// ---------------------------------------------------------------------------------------------- small parts

/** A state: glyph, then the word. Never brightness alone. */
function St({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c03-st" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

/** A link to a prototype screen, or an inert item where the prototype has no such page. */
function Go({ item, href }: { item: PageLink; href: P['href'] }) {
  if (item.screen === null)
    return (
      <span className="c03-link" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="c03-link" to={href(item.screen)}>
      <span aria-hidden="true">▸ </span>
      {item.label}
    </Link>
  );
}

function Btn({
  children,
  primary,
  danger,
  disabled,
  pressed,
  title,
  onClick,
  busy,
}: {
  children: ReactNode;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean | undefined;
  pressed?: boolean;
  title?: string | undefined;
  onClick?: () => void;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      className="c03-btn"
      data-primary={primary ? 'true' : undefined}
      data-danger={danger ? 'true' : undefined}
      aria-pressed={pressed}
      aria-busy={busy ? 'true' : undefined}
      disabled={disabled}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A block meter: filled and empty cells, then the words. Over its budget, the bar is inverse. */
function Gauge({ meter, hot }: { meter: Meter; hot?: boolean }) {
  const p = meter.percent;
  const full = p === null ? 0 : Math.round((Math.max(0, Math.min(100, p)) / 100) * CELLS);
  return (
    <div className="c03-gauge" data-hot={hot ? 'true' : undefined}>
      <span className="c03-gauge__label">{meter.label}</span>
      <span
        className="c03-gauge__bar"
        role="meter"
        aria-label={meter.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={p ?? undefined}
        aria-valuetext={meter.text}
      >
        <span aria-hidden="true">
          <span className="c03-gauge__on">{'█'.repeat(full)}</span>
          <span className="c03-gauge__off">{'░'.repeat(CELLS - full)}</span>
        </span>
      </span>
      <span className="c03-gauge__text">{meter.text}</span>
    </div>
  );
}

/** A frame: an inverse title bar over a box. The command that reads the same thing sits at the right of the bar. */
function Frame({
  head,
  id,
  tone,
  children,
  wide,
  action,
}: {
  head: Pick<SectionHead, 'title' | 'count' | 'hint' | 'cli'>;
  id: string;
  tone?: 'warn' | 'problem' | undefined;
  children: ReactNode;
  wide?: boolean;
  action?: ReactNode;
}) {
  return (
    <section
      className="c03-frame"
      data-tone={tone}
      data-wide={wide ? 'true' : undefined}
      aria-labelledby={id}
    >
      <header className="c03-frame__bar">
        <h2 id={id}>
          {head.title}
          {head.count === null ? (
            ''
          ) : (
            <span className="c03-frame__count"> {head.count}</span>
          )}
        </h2>
        {head.cli ? (
          <code className="c03-frame__cli">
            <span aria-hidden="true">$ </span>
            {head.cli}
          </code>
        ) : null}
      </header>
      <div className="c03-frame__body">
        {head.hint ? <p className="c03-frame__hint">{head.hint}</p> : null}
        {children}
        {action ? <div className="c03-frame__action">{action}</div> : null}
      </div>
    </section>
  );
}

function Tiles({
  tiles,
  href,
  label,
}: {
  tiles: readonly Tile[];
  href: P['href'];
  label?: string;
}) {
  return (
    <ul className="c03-tiles" aria-label={label}>
      {tiles.map((t) => (
        <li key={t.id} className="c03-tile" data-tone={t.tone}>
          <span className="c03-tile__label">
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </span>
          <span
            className="c03-tile__num"
            data-long={t.value.length > 5 ? 'true' : undefined}
          >
            {t.value}
            {t.unit ? <span className="c03-tile__unit"> {t.unit}</span> : null}
          </span>
          {t.note ? <span className="c03-tile__note">{t.note}</span> : null}
          {t.link ? <Go item={t.link} href={href} /> : null}
        </li>
      ))}
    </ul>
  );
}

function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="c03-chips">
      {chips.map((c) => (
        <span key={c.id} className="c03-chip">
          <button type="button" aria-pressed={c.current}>
            <span aria-hidden="true">{c.current ? '■' : '□'}</span> {c.label}
            {c.count === null ? '' : ` ${c.count}`}
          </button>
          {c.cli ? <code>{c.cli}</code> : null}
        </span>
      ))}
    </div>
  );
}

/** A real table. A phone restacks each row as a small record; the labels come from the column heads. */
function Tbl({
  caption,
  columns,
  rows,
  keyOf,
  flag,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  keyOf: (i: number) => string;
  flag?: (i: number) => boolean;
}) {
  return (
    <div className="c03-tbl">
      <table>
        <caption className="kit-sr">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={keyOf(i)} data-flag={flag?.(i) ? 'true' : undefined}>
              {cells.map((cell, j) =>
                j === 0 ? (
                  <th
                    key={columns[j]?.id ?? j}
                    scope="row"
                    data-label={columns[j]?.label}
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={columns[j]?.id ?? j} data-label={columns[j]?.label}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Opt({
  kind,
  name,
  label,
  checked,
  disabled,
  help,
  title,
}: {
  kind: 'checkbox' | 'radio' | 'switch';
  name?: string;
  label: ReactNode;
  checked?: boolean;
  disabled?: boolean | undefined;
  help?: string | null | undefined;
  title?: string | undefined;
}) {
  return (
    <label
      className="c03-opt"
      data-disabled={disabled ? 'true' : undefined}
      title={title}
    >
      <input
        type={kind === 'radio' ? 'radio' : 'checkbox'}
        name={name}
        defaultChecked={checked}
        disabled={disabled}
      />
      <span className="c03-mark" data-kind={kind} aria-hidden="true" />
      <span className="c03-opt__text">
        {label}
        {help ? <small className="c03-opt__help"> {help}</small> : null}
      </span>
    </label>
  );
}

// ---------------------------------------------------------------------------------------------- frame of the app

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  );
  useEffect(() => {
    const m = window.matchMedia(query);
    const h = () => setOn(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, [query]);
  return on;
}

function Palette({
  nav,
  ui,
  onClose,
}: {
  nav: P['nav'];
  ui: P['ui'];
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const list = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !box.current) return;
    const f = [...box.current.querySelectorAll<HTMLElement>('input, a[href]')];
    if (f.length === 0) return;
    const first = f[0]!;
    const last = f[f.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="c03-pal" onKeyDown={onKey}>
      <div className="c03-pal__veil" onClick={onClose} aria-hidden="true" />
      <div
        className="c03-pal__box"
        role="dialog"
        aria-modal="true"
        aria-label={ui.shell.commandsTitle}
        ref={box}
      >
        <div className="c03-pal__bar">
          <span>{ui.shell.commandsTitle}</span>
          <span aria-hidden="true">{ui.shell.paletteHint}</span>
        </div>
        <label className="c03-pal__q">
          <span aria-hidden="true">{ui.product} ❯</span>
          <input
            type="text"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={ui.shell.commandsSearch}
            aria-label={ui.shell.commandsSearch}
          />
        </label>
        {list.length === 0 ? (
          <p className="c03-pal__empty">{ui.shell.commandsEmpty}</p>
        ) : (
          <ul className="c03-pal__list">
            {list.map((c) => (
              <li key={c.id}>
                {c.href ? (
                  <Link to={c.href} onClick={onClose}>
                    <span>{c.label}</span>
                    <span className="c03-pal__hint">{c.hint}</span>
                  </Link>
                ) : (
                  <span aria-disabled="true">
                    <span>{c.label}</span>
                    <span className="c03-pal__hint">{c.hint}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Frameset({ p, children }: { p: P; children: ReactNode }) {
  const { nav, data, ui, screen } = p;
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [pal, setPal] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const head = data.pages[screen];
  const sum = data.summary;
  const needs = data.needsYou.length;
  const healthy = sum.machinesOnline === sum.machinesTotal;

  useEffect(() => {
    setOpen(false);
  }, [screen]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPal(true);
        return;
      }
      const f = /^F([1-7])$/.exec(e.key);
      if (f && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const a = nav.areas[Number(f[1]) - 1];
        if (a?.href) {
          e.preventDefault();
          go(a.href);
        }
        return;
      }
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key === '/') {
        const s = document.querySelector<HTMLElement>('.c03 main input[type="search"]');
        if (s) {
          e.preventDefault();
          s.focus();
        }
      } else if (e.key === 'j' || e.key === 'k') {
        const all = [
          ...document.querySelectorAll<HTMLElement>(
            '.c03 main a[href], .c03 main button:not(:disabled), .c03 main summary',
          ),
        ];
        const i = all.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'j' ? Math.min(all.length - 1, i + 1) : Math.max(0, i - 1);
        all[next < 0 ? 0 : next]?.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [nav.areas, go]);

  const closePal = () => {
    setPal(false);
    opener.current?.focus();
  };

  const place = head.cli ?? nav.place.words;

  return (
    <div className="c03-screen">
      <div className="c03-glass" aria-hidden="true" />
      <header className="c03-top">
        <div className="c03-titlebar">
          <span className="c03-titlebar__product">
            <span aria-hidden="true">▌</span>
            {nav.header.product}
          </span>
          <span className="c03-titlebar__stat">
            <span aria-hidden="true">{healthy ? '✓' : '◷'}</span> {nav.header.status}
          </span>
          <span className="c03-titlebar__stat c03-titlebar__live">
            <span aria-hidden="true" className="c03-pulse">
              ●
            </span>{' '}
            {nav.header.live}
          </span>
          {needs > 0 ? (
            <Link className="c03-titlebar__need" to={p.href('overview')}>
              <span aria-hidden="true">◷</span> {ui.shell.needsYou} {needs}
            </Link>
          ) : null}
          <span className="c03-titlebar__user">
            {nav.header.login}{' '}
            <span className="c03-titlebar__role">{nav.header.role}</span>
          </span>
        </div>

        <div className="c03-cmdrow">
          <button
            type="button"
            className="c03-cmd"
            ref={opener}
            onClick={() => setPal(true)}
            aria-haspopup="dialog"
            aria-label={`${ui.shell.commands} ${ui.shell.paletteHint}`}
          >
            <span className="c03-cmd__prompt" aria-hidden="true">
              {ui.product} ❯
            </span>
            <span className="c03-cmd__line">{place}</span>
            <span className="c03-caret" aria-hidden="true" />
            <span className="c03-cmd__hint" aria-hidden="true">
              {ui.shell.paletteHint}
            </span>
          </button>
          <button
            type="button"
            className="c03-menubtn"
            aria-expanded={open}
            aria-controls="c03-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <span aria-hidden="true">{open ? '▾' : '▸'}</span> {ui.shell.menuHere}:{' '}
            {nav.area.label}
          </button>
        </div>

        <div id="c03-menu" className="c03-menu" data-open={open ? 'true' : 'false'}>
          <nav aria-label={ui.shell.areas} className="c03-areas">
            <ul>
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  {a.href ? (
                    <Link
                      to={a.href}
                      aria-current={
                        a.current ? (a.sub.length ? 'true' : 'page') : undefined
                      }
                    >
                      <kbd aria-hidden="true">F{i + 1}</kbd> {a.label}
                    </Link>
                  ) : (
                    <span aria-disabled="true" title={ui.shell.notBuilt}>
                      <kbd aria-hidden="true">F{i + 1}</kbd> {a.label}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav aria-label={nav.subLabel || nav.area.label} className="c03-subs">
              <ul>
                {nav.sub.map((s) => (
                  <li key={s.id}>
                    {s.href ? (
                      <Link to={s.href} aria-current={s.current ? 'page' : undefined}>
                        {s.label}
                      </Link>
                    ) : (
                      <span aria-disabled="true" title={ui.shell.notBuilt}>
                        {s.label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </header>

      <main id="screen" className="c03-main" tabIndex={-1}>
        {nav.trail.length > 0 ? (
          <nav aria-label={ui.shell.youAreHere} className="c03-trail">
            <ol>
              {nav.trail.map((c, i) => (
                <li key={`${c.label}-${i}`}>
                  {c.href ? (
                    <Link to={c.href}>{c.label}</Link>
                  ) : (
                    <span aria-current={i === nav.trail.length - 1 ? 'page' : undefined}>
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className="c03-title">
          <h1>
            <span aria-hidden="true">▌</span>
            {head.title}
          </h1>
          {head.lead ? <p className="c03-lead">{head.lead}</p> : null}
        </div>
        {children}
      </main>

      <footer className="c03-legend">
        <ul className="c03-legend__keys" aria-label={ui.shell.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
          <li>
            <kbd>{ui.shell.paletteHint}</kbd> {ui.shell.commands}
          </li>
        </ul>
        <ul className="c03-legend__f" aria-hidden="true">
          {nav.areas.map((a, i) => (
            <li key={a.id} data-current={a.current ? 'true' : undefined}>
              <kbd>F{i + 1}</kbd>
              {a.label}
            </li>
          ))}
        </ul>
      </footer>

      {pal ? <Palette nav={nav} ui={ui} onClose={closePal} /> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machines helpers

function machineTone(p: P, name: string): { tone: Tone; word: string; over: boolean } {
  const m = p.data.machines.find((x) => x.name === name);
  if (!m) return { tone: 'off', word: '', over: false };
  const word = p.ui.machineState[m.state];
  if (m.state === 'offline') return { tone: 'problem', word, over: false };
  if (m.overBudget)
    return { tone: 'problem', word: `${word}, ${p.ui.overBudget}`, over: true };
  if (m.state === 'drained') return { tone: 'warn', word, over: false };
  if (m.state === 'busy') return { tone: 'info', word, over: false };
  return { tone: 'ok', word, over: false };
}

// ---------------------------------------------------------------------------------------------- chart

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function SpanBar({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c03-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start, t),
          '--len': pct(Math.max(end - s.start, 2), t),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
      <span className="c03-span__txt"> {s.label}</span>
    </span>
  );
}

function Chart({ t }: { t: Timeline }) {
  const narrow = useMedia('(max-width: 719px)');
  const [asTable, setAsTable] = useState<boolean | null>(null);
  const table = asTable ?? narrow;
  return (
    <Frame head={t.section} id="c03-chart" wide>
      <div className="c03-chart__tools">
        <Btn pressed={table} onClick={() => setAsTable(!table)}>
          {t.showAsTable}
        </Btn>
        <span className="c03-dim">{t.hint}</span>
      </div>
      {table ? (
        <Tbl
          caption={t.label}
          columns={t.columns}
          keyOf={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      ) : (
        <div className="c03-chart" role="img" aria-label={t.label}>
          <div className="c03-chart__axis">
            {t.ticks.map((x) => (
              <span
                key={x.minute}
                style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
              >
                {x.label}
              </span>
            ))}
            <span
              className="c03-chart__now"
              style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
            >
              ▼ {t.nowLabel}
            </span>
          </div>
          <div className="c03-chart__grid">
            {t.machines.map((m) => (
              <div key={m.machineId} className="c03-chart__machine">
                <h3>{m.name}</h3>
                {[...m.slots, m.waiting].map((slot) => (
                  <div key={slot.id} className="c03-chart__row">
                    <span className="c03-chart__label">{slot.label}</span>
                    <span className="c03-chart__track">
                      <span
                        className="c03-chart__nowline"
                        style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
                      />
                      {slot.spans.map((s) => (
                        <SpanBar key={s.id} s={s} t={t} />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="c03-legendline">
        <span className="c03-dim">{t.legendTitle}: </span>
        {t.legend.map((l) => (
          <span key={l.state} className="c03-legendline__item" data-state={l.state}>
            <span className="c03-legendline__swatch" aria-hidden="true" />
            {l.glyph} {l.word}
          </span>
        ))}
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------- screens

function Overview(p: P) {
  const o = p.data.overview;
  const f = p.data.findings;
  return (
    <>
      <div className="c03-cols" data-cols="2">
        <Frame
          head={{
            title: p.ui.shell.needsYou,
            count: p.data.needsYou.length,
            hint: null,
            cli: null,
          }}
          id="c03-needs"
          tone="warn"
        >
          {p.data.needsYou.length === 0 ? (
            <p>{p.ui.empty.needsYou}</p>
          ) : (
            <ul className="c03-needs">
              {p.data.needsYou.map((n) => (
                <li key={n.id}>
                  <St tone="warn">{n.text}</St>
                  <Link className="c03-link" to={p.href(n.screen)}>
                    <span aria-hidden="true">▸ </span>
                    {n.action}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Frame>
        <Frame
          head={{ title: p.ui.sections.doctor, count: f.length, hint: null, cli: null }}
          id="c03-doctor"
        >
          {f.length === 0 ? (
            <p>{p.ui.empty.findings}</p>
          ) : (
            <ul className="c03-finds">
              {f.map((x) => (
                <li key={x.id} data-sev={x.severity}>
                  <St
                    tone={
                      x.severity === 'problem'
                        ? 'problem'
                        : x.severity === 'needs-you'
                          ? 'warn'
                          : 'info'
                    }
                  >
                    {p.ui.severity[x.severity]}
                  </St>
                  <strong>{x.title}</strong>
                  <span className="c03-dim">{x.text}</span>
                </li>
              ))}
            </ul>
          )}
        </Frame>
      </div>

      <Tiles tiles={o.countTiles} href={p.href} />
      <Tiles tiles={o.savingsTiles} href={p.href} />

      <div className="c03-cols" data-cols="2">
        <Frame head={o.bestNext} id="c03-best">
          <p className="c03-big">{o.bestNext.line}</p>
          <p className="c03-dim">{o.bestNext.saves}</p>
          <Go item={o.bestNext.link} href={p.href} />
        </Frame>
        <Frame head={o.nextToStart} id="c03-next">
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c03-list">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code>
                  <St tone={r.tone}>{r.status}</St>
                  <span className="c03-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <Go item={o.nextToStart.link} href={p.href} />
        </Frame>
      </div>

      <Frame head={o.machines} id="c03-machines" wide>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <Go item={o.machines.addLink} href={p.href} />
          </p>
        ) : (
          <ul className="c03-cards">
            {o.machines.cards.map((c) => {
              const mt = machineTone(p, c.title);
              return (
                <li
                  key={c.machineId}
                  className="c03-card"
                  data-tone={mt.tone === 'ok' || mt.tone === 'info' ? undefined : mt.tone}
                >
                  <h3>{c.title}</h3>
                  {c.status ? <St tone={mt.tone}>{c.status}</St> : null}
                  {mt.over ? <St tone="problem">{p.ui.overBudget}</St> : null}
                  <Gauge meter={c.cpu} hot={mt.over} />
                  <Gauge meter={c.memory} />
                  <p className="c03-dim">{c.running}</p>
                  <Go item={c.link} href={p.href} />
                </li>
              );
            })}
          </ul>
        )}
      </Frame>

      <Frame head={o.routing} id="c03-routing">
        {o.routing.labels.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <ul className="c03-labels">
            {o.routing.labels.map((l) => (
              <li key={l}>
                <code>{l}</code>
              </li>
            ))}
          </ul>
        )}
        <Go item={o.routing.link} href={p.href} />
      </Frame>

      <BoardFrame {...p} />

      <Chart t={o.timeline} />
    </>
  );
}

function Machines(p: P) {
  const m = p.data.machinesList;
  return (
    <>
      <Frame head={m.section} id="c03-mlist" wide>
        <label className="c03-search">
          <span aria-hidden="true">/</span>
          <input type="search" placeholder={m.search} aria-label={m.search} />
        </label>
        <Chips label={m.chips.label} chips={m.chips.chips} />
        <p className="c03-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Tbl
            caption={m.caption}
            columns={m.columns}
            keyOf={(i) => m.rows[i]!.id}
            flag={(i) => machineTone(p, m.rows[i]!.name).tone === 'problem'}
            rows={m.rows.map((r) => {
              const mt = machineTone(p, r.name);
              return [
                <Link key="l" className="c03-link" to={p.href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                r.pool,
                r.budget,
                <St key="s" tone={mt.tone}>
                  {r.state}
                  {mt.over ? ` · ${p.ui.overBudget}` : ''}
                </St>,
                <Link key="a" className="c03-link" to={p.href('machine')}>
                  {r.action.label}
                </Link>,
              ];
            })}
          />
        )}
      </Frame>
      <div className="c03-primary">
        <Link className="c03-btn" data-primary="true" to={p.href('add-machine')}>
          {m.primary.label}
        </Link>
      </div>
    </>
  );
}

function BlockView({ b, idx }: { b: Block; idx: string }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c03-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c03-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <ul className="c03-tiles c03-tiles--small">
          {b.tiles.map((t) => (
            <li key={t.id} className="c03-tile" data-tone={t.tone}>
              <span className="c03-tile__label">{t.label}</span>
              <span className="c03-tile__num">
                {t.value}
                {t.unit ? <span className="c03-tile__unit"> {t.unit}</span> : null}
              </span>
              {t.note ? <span className="c03-tile__note">{t.note}</span> : null}
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <Tbl
          caption={b.caption}
          columns={b.columns}
          keyOf={(i) => `${idx}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="c03-fieldset">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <Opt
              key={o.label}
              kind="radio"
              name={`${idx}-${b.label}`}
              label={o.label}
              checked={o.selected}
              help={o.help}
            />
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c03-field">
          <span>{b.label}</span>
          <input type="text" defaultValue={b.value} size={6} />
          {b.unit ? <span className="c03-dim">{b.unit}</span> : null}
          {b.help ? <small className="c03-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return <Opt kind="switch" label={`${b.label}  ${b.text}`} checked={b.on} />;
    case 'check':
      return <Opt kind="checkbox" label={b.label} checked={b.checked} help={b.help} />;
    case 'button':
      return (
        <div>
          <Btn danger={b.danger}>{b.label}</Btn>
        </div>
      );
  }
}

function MachineScreen(p: P) {
  const m = p.data.machinePage;
  return (
    <div className="c03-machine">
      <div className="c03-machine__stop">
        <Btn>{m.stop}</Btn>
        <span className="c03-dim">{m.hint}</span>
      </div>
      <nav className="c03-index" aria-label={p.ui.shell.youAreHere}>
        <ol>
          {m.sections.map((s) => (
            <li key={s.id}>
              <a href={`#c03-${s.id}`}>{s.title}</a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="c03-machine__body">
        {m.sections.map((s) => (
          <Frame
            key={s.id}
            head={{ title: s.title, count: null, hint: null, cli: null }}
            id={`c03-${s.id}`}
            tone={s.id === 'remove' ? 'problem' : undefined}
          >
            <div className="c03-stack">
              {s.blocks.map((b, i) => (
                <BlockView key={`${s.id}-${i}`} b={b} idx={`${s.id}-${i}`} />
              ))}
            </div>
          </Frame>
        ))}
        <div className="c03-savebar">
          <St tone="warn">{m.saveBar.unsaved}</St>
          <Btn disabled>{m.saveBar.cancel}</Btn>
          <Btn primary disabled>
            {m.saveBar.save}
          </Btn>
        </div>
      </div>
    </div>
  );
}

function PoolScreen(p: P) {
  const o = p.data.pool;
  return (
    <>
      <Tiles tiles={o.tiles} href={p.href} />
      <PoolViews {...p} />
      <Frame
        head={o.queuePlan}
        id="c03-queue"
        tone={o.queuePlan.rows.some((r) => r.needsYou) ? 'warn' : undefined}
        wide
      >
        <Go item={o.queuePlan.link} href={p.href} />
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Tbl
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            keyOf={(i) => o.queuePlan.rows[i]!.id}
            flag={(i) => o.queuePlan.rows[i]!.needsYou !== null}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code>
                <span className="c03-dim">
                  {' '}
                  {r.repository} {r.runId}
                </span>
              </>,
              <>
                {r.needsYou ? <St tone="warn">{r.needsYou}</St> : null} {r.why}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Frame>
      <div className="c03-cols" data-cols="2">
        <Frame head={o.running} id="c03-running">
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <Tbl
              caption={o.running.caption}
              columns={o.running.columns}
              keyOf={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" className="c03-link" to={p.href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <St key="s" tone={r.tone}>
                  {r.state}
                </St>,
                r.timer,
              ])}
            />
          )}
        </Frame>
        <Frame head={o.routing} id="c03-labels">
          {o.routing.rows.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <Tbl
              caption={o.routing.caption}
              columns={o.routing.columns}
              keyOf={(i) => o.routing.rows[i]!.label}
              rows={o.routing.rows.map((r) => [
                <code key="c">{r.label}</code>,
                r.jobs,
                r.runners,
              ])}
            />
          )}
        </Frame>
      </div>
    </>
  );
}

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  return (
    <>
      <Frame head={j.section} id="c03-jobs" wide>
        <div className="c03-toolbar">
          <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
          <div role="group" aria-label={j.view.label} className="c03-seg">
            {j.view.options.map((o) => (
              <button key={o.id} type="button" aria-pressed={o.current}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <label className="c03-search">
          <span aria-hidden="true">/</span>
          <input
            type="search"
            placeholder={j.search.placeholder}
            aria-label={j.search.label}
          />
        </label>
        <details className="c03-details" open>
          <summary>
            {j.filters.toggle}:{' '}
            <span className="c03-dim">{j.filters.summary.join(' · ')}</span>
          </summary>
          <div className="c03-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c03-select">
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
        <p className="c03-dim">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{p.ui.empty.jobs}</p>
        ) : (
          <Tbl
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            keyOf={(i) => j.rows[i]!.id}
            flag={(i) => j.rows[i]!.tone === 'problem'}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <span className="c03-dim c03-sub">
                  {r.repository} {r.runId}
                </span>
              </>,
              <St key="s" tone={r.tone}>
                {r.status}
              </St>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c03-why">
                  <summary>{j.why}</summary>
                  <span>{r.why}</span>
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c03-dim">{j.footer}</p>
      </Frame>
      <div className="c03-primary">
        <Btn>{j.export}</Btn>
      </div>
    </>
  );
}

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  return (
    <>
      <Tiles tiles={r.tiles} href={p.href} />
      <div className="c03-note">
        <St tone="warn">{r.note.text}</St>
        <Btn>{r.note.action}</Btn>
      </div>
      <div className="c03-cols" data-cols="2">
        {r.groups.map((g) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Frame
              key={g.id}
              head={g.section}
              id={`c03-${g.id}`}
              tone={g.id === 'needs-you' ? 'warn' : undefined}
              action={
                g.action ? (
                  <Btn disabled title={g.action.locked ?? undefined}>
                    {g.action.label}
                  </Btn>
                ) : null
              }
            >
              {g.rows.length === 0 ? (
                <p>{g.empty}</p>
              ) : (
                <ul className="c03-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id}>
                      <Opt
                        kind="checkbox"
                        label={row.name}
                        disabled={row.locked !== null}
                        title={row.locked ?? undefined}
                        help={row.aside}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Frame>
          ),
        )}
      </div>
      <div className="c03-actionbar">
        <span>{r.actionBar.selected}</span>
        <Btn>{r.actionBar.add}</Btn>
        <Btn primary disabled title={r.actionBar.locked}>
          {r.actionBar.primary}
        </Btn>
      </div>
      <div className="c03-cols" data-cols="2">
        <Frame head={r.githubApp} id="c03-app">
          <dl className="c03-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Frame>
        <Frame head={r.switchPane} id="c03-switch">
          <p>{r.switchPane.text}</p>
          <div>
            <Btn>{r.switchPane.button}</Btn>
          </div>
        </Frame>
      </div>
    </>
  );
}

const SURE: Record<string, Tone> = { sure: 'ok', likely: 'info', 'a guess': 'off' };

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  return (
    <>
      <div className="c03-toolbar">
        <div role="group" aria-label={s.views.label} className="c03-seg">
          {s.views.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} />
      </div>
      <Frame head={s.section} id="c03-sugg" wide>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Tbl
            caption={s.caption}
            columns={s.columns}
            keyOf={(i) => s.rows[i]!.id}
            flag={(i) => s.rows[i]!.rank === 1}
            rows={s.rows.map((r) => [
              r.rank,
              <>
                <strong>{r.title}</strong>
                <span className="c03-dim c03-sub">
                  {r.fixLabel} {r.fix}
                </span>
              </>,
              <St key="s" tone={SURE[r.sure] ?? 'off'}>
                {r.sure}
              </St>,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Frame>
      <div className="c03-primary">
        <Btn primary>{s.primary}</Btn>
      </div>
    </>
  );
}

const PROG: Record<string, Tone> = {
  done: 'ok',
  active: 'info',
  later: 'off',
  failed: 'problem',
};

function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const running = st.id === 'running';
  const failed = st.id === 'failed';
  return (
    <>
      <nav aria-label={w2.stateLabel} className="c03-seg c03-seg--links">
        {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
          <Link
            key={k}
            to={wizardHref(k)}
            aria-current={k === wizardState ? 'true' : undefined}
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>
      <section aria-labelledby="c03-steps" className="c03-stepsbox">
        <h2 id="c03-steps" className="kit-sr">
          {w2.steps}
        </h2>
        <ol className="c03-steps">
          {w.steps.map((s, i) => {
            const cur = i === st.current;
            const later = i > st.current;
            return (
              <li
                key={s.id}
                data-step={
                  cur
                    ? failed
                      ? 'failed'
                      : running
                        ? 'running'
                        : 'current'
                    : later
                      ? 'later'
                      : 'past'
                }
                aria-current={cur ? 'step' : undefined}
                aria-disabled={later ? 'true' : undefined}
              >
                <span className="c03-steps__n">
                  <span aria-hidden="true">
                    {cur ? (failed ? '✕' : running ? '▶' : '■') : later ? '□' : '✓'}
                  </span>{' '}
                  {i + 1}
                </span>
                <strong>{s.name}</strong>
                <span className="c03-steps__line">{s.line}</span>
              </li>
            );
          })}
        </ol>
      </section>
      <div className="c03-cols" data-cols="2">
        <Frame
          head={{ title: ui.screens['add-machine'], count: null, hint: null, cli: null }}
          id="c03-wiz"
          tone={failed ? 'problem' : undefined}
        >
          <p
            className="c03-big"
            role={failed ? 'alert' : 'status'}
            aria-busy={running ? 'true' : undefined}
          >
            <St
              tone={
                failed ? 'problem' : st.id === 'done' ? 'ok' : running ? 'info' : 'warn'
              }
            >
              {st.line}
            </St>
          </p>
          {st.current <= 1 || st.current === 3 ? (
            <div className="c03-stack">
              <fieldset className="c03-fieldset" disabled={running}>
                <legend>{w2.system}</legend>
                {w.systems.map((s, i) => (
                  <Opt
                    key={s.id}
                    kind="radio"
                    name="c03-system"
                    label={s.label}
                    checked={i === 0}
                    disabled={running}
                  />
                ))}
              </fieldset>
              <fieldset className="c03-fieldset" disabled={running}>
                <legend>{w2.how}</legend>
                {w.methods.map((m, i) => (
                  <Opt
                    key={m.id}
                    kind="radio"
                    name="c03-how"
                    label={m.label}
                    checked={i === 0}
                    disabled={running}
                  />
                ))}
              </fieldset>
            </div>
          ) : null}
          <div className="c03-actions">
            <Btn
              primary
              disabled={running}
              busy={running}
              title={running ? ui.busy.joining : undefined}
            >
              {running ? <span aria-hidden="true">▶ </span> : null}
              {st.primary}
            </Btn>
            {st.stop ? <Btn danger>{st.stop}</Btn> : null}
          </div>
        </Frame>
        <div className="c03-stack">
          {st.current <= 1 || st.current === 3 ? (
            <Frame
              head={{ title: w2.command, count: null, hint: null, cli: null }}
              id="c03-cmdf"
            >
              <pre className="c03-pre">
                <span aria-hidden="true">$ </span>
                {w.joinCommand.linux}
              </pre>
              <p>
                <span className="c03-dim">{w2.oneTimeCode}: </span>
                <code className="c03-code">{w.oneTimeCode}</code>
              </p>
              <p className="c03-dim">{w.codeLine}</p>
              <div>
                <Btn>{ui.actions.copy}</Btn>
              </div>
            </Frame>
          ) : null}
          <Frame
            head={{ title: w2.live, count: null, hint: null, cli: null }}
            id="c03-live"
            tone={failed ? 'problem' : undefined}
          >
            <ol className="c03-progress" aria-busy={running ? 'true' : undefined}>
              {st.progress.map((q) => (
                <li key={q.name} data-status={q.status}>
                  <St tone={PROG[q.status] ?? 'off'}>
                    {q.name}
                    {q.status === 'failed' ? ` · ${ui.severity.problem}` : ''}
                    {q.status === 'active' ? ` · ${ui.busy.joining}` : ''}
                  </St>
                  {q.status === 'active' ? (
                    <span className="c03-caret" aria-hidden="true" />
                  ) : null}
                </li>
              ))}
            </ol>
          </Frame>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- shared parts

function BoardFrame(p: P) {
  return (
    <Frame
      head={{ title: p.ui.steps.title, count: null, hint: null, cli: null }}
      id="c03-board-overview"
      wide
    >
      <StepBoard
        env={p}
        scope="overview"
        id="c03-board-overview-part"
        headingLevel={3}
        bare
      />
    </Frame>
  );
}

/** Pool > Overview: the Pool tree and the overview Step board, one switch. */
function PoolViews(p: P) {
  const [view, setView] = useState<'board' | 'tree'>('board');
  const s = p.ui.steps;
  return (
    <Frame
      head={{
        title: view === 'board' ? s.title : p.ui.graph.title,
        count: null,
        hint: null,
        cli: null,
      }}
      id="c03-views"
      wide
    >
      <PartsLive env={p}>
        <div role="group" aria-label={s.view.label} className="c03-switch">
          <Btn pressed={view === 'board'} onClick={() => setView('board')}>
            {s.title}
          </Btn>
          <Btn pressed={view === 'tree'} onClick={() => setView('tree')}>
            {p.ui.graph.title}
          </Btn>
        </div>
        {view === 'board' ? (
          <StepBoard env={p} scope="overview" id="c03-board-pool" headingLevel={3} bare />
        ) : (
          <PoolTree env={p} id="c03-tree" />
        )}
      </PartsLive>
    </Frame>
  );
}

/** Pool > Jobs > a run: `?run=r-4118` picks the run; without it the busiest run shows. */
function RunScreen(p: P) {
  const [q] = useSearchParams();
  return (
    <Frame
      head={{ title: p.ui.steps.title, count: null, hint: null, cli: null }}
      id="c03-run"
      wide
    >
      <StepBoard
        env={p}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="c03-board-run"
        headingLevel={3}
        bare
      />
    </Frame>
  );
}

/** A runner: its board, and the board of its machine (one lane per runner of the machine). */
function RunnerScreen(p: P) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={p}>
      <Frame
        head={{ title: p.ui.steps.title, count: null, hint: null, cli: null }}
        id="c03-runner"
        wide
      >
        <StepBoard
          env={p}
          scope="runner"
          subject={runner}
          id="c03-board-runner"
          headingLevel={3}
          bare
        />
      </Frame>
      <Frame
        head={{ title: p.data.pages.machine.title, count: null, hint: null, cli: null }}
        id="c03-runner-machine"
        wide
      >
        <StepBoard
          env={p}
          scope="machine"
          subject={machine}
          id="c03-board-machine"
          headingLevel={3}
          bare
        />
      </Frame>
    </PartsLive>
  );
}

// ---------------------------------------------------------------------------------------------- Settings > UX

/** A controlled radio in the phosphor style: ( ) and (•). */
function Radio({
  name,
  value,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string | number;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="c03-opt">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
      />
      <span className="c03-mark" data-kind="radio" aria-hidden="true" />
      <span className="c03-opt__text">{children}</span>
    </label>
  );
}

/** Five blocks in the colours of a theme side. The colours are data, carried as CSS variables. */
function Swatch({ set, word }: { set: ThemeVars; word: string }) {
  return (
    <span
      className="c03-sw"
      style={
        {
          '--sw-bg': set['bg-0'],
          '--sw-1': set.text,
          '--sw-2': set.accent,
          '--sw-3': set.ok,
          '--sw-4': set.waiting,
          '--sw-5': set.problem,
        } as React.CSSProperties
      }
    >
      <span className="c03-sw__word">{word}</span>
      <span className="c03-sw__blocks" aria-hidden="true">
        <i>█</i>
        <i>█</i>
        <i>█</i>
        <i>█</i>
        <i>█</i>
      </span>
    </span>
  );
}

/** A small preview of a layout in the theme in force: an inverse bar, a menu row, tiles, rows. */
function Preview() {
  return (
    <span className="c03-pv" aria-hidden="true">
      <span className="c03-pv__bar">▌████████</span>
      <span className="c03-pv__menu">░▒▓ ░▒▓ ░▒▓</span>
      <span className="c03-pv__tiles">▇▇ ▆▆ ▅▅</span>
      <span className="c03-pv__rows">█▓▒░░░░░░</span>
    </span>
  );
}

function UxScreen(p: P) {
  const u = p.data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${p.ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  return (
    <>
      <Frame head={u.layout} id="c03-ux-layout" wide>
        <p>{u.layout.help}</p>
        <ul className="c03-uxlist">
          {p.data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="c03-uxcard"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview />
                  <span className="c03-uxcard__name">
                    <span aria-hidden="true">{current ? '[x] ' : '[ ] '}</span>
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </span>
                  <span className="c03-dim">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Frame>
      <Frame head={u.theme} id="c03-ux-theme" wide>
        <fieldset className="c03-fieldset">
          <legend>{u.theme.title}</legend>
          <p>{u.theme.help}</p>
          <ul className="c03-uxthemes">
            {themes.map((t) => (
              <li key={t.id}>
                <Radio
                  name="ux-theme"
                  value={t.id}
                  checked={prefs.theme === t.id}
                  onChange={() => prefs.setTheme(t.id)}
                >
                  <span className="c03-uxtheme">
                    <span className="c03-uxtheme__name">{t.name}</span>
                    <Swatch set={t.set.dark} word={u.sides.dark} />
                    <Swatch set={t.set.light} word={u.sides.light} />
                  </span>
                </Radio>
              </li>
            ))}
          </ul>
        </fieldset>
      </Frame>
      <div className="c03-cols" data-cols="3">
        <fieldset className="c03-fieldset">
          <legend>{u.graphs.label}</legend>
          <p>{u.graphs.help}</p>
          {u.graphs.choices.map((c) => (
            <Radio
              key={c.value}
              name="ux-graphs"
              value={c.value}
              checked={prefs.graphs === c.value}
              onChange={() => prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')}
            >
              {c.label}
            </Radio>
          ))}
        </fieldset>
        <fieldset className="c03-fieldset">
          <legend>{u.textSize.label}</legend>
          <p>{u.textSize.help}</p>
          {TEXT_SIZE_STEPS.map((n) => (
            <Radio
              key={n}
              name="ux-text"
              value={n}
              checked={prefs.textSize === n}
              onChange={() => prefs.setTextSize(n)}
            >
              {n}%
            </Radio>
          ))}
        </fieldset>
        <fieldset className="c03-fieldset">
          <legend>{u.mode.label}</legend>
          <p>{u.mode.help}</p>
          {u.mode.choices.map((c) => (
            <Radio
              key={c.value}
              name="ux-mode"
              value={c.value}
              checked={prefs.modeChoice === c.value}
              onChange={() =>
                prefs.setModeChoice(
                  c.value === 'light'
                    ? 'light'
                    : c.value === 'system'
                      ? 'system'
                      : 'dark',
                )
              }
            >
              {c.label}
            </Radio>
          ))}
        </fieldset>
      </div>
    </>
  );
}

const BODIES: Record<AppScreenId, (p: P) => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
  ux: UxScreen,
  run: RunScreen,
  runner: RunnerScreen,
};

export default function C03(p: LayoutProps) {
  const Body = BODIES[p.screen];
  return (
    <Frameset p={p}>
      <Body {...p} />
    </Frameset>
  );
}
