// Layout "Prompt" (round two c02, carried into round three as it was): the page is a shell session. The place is a prompt line, the command line on top is always
// there and is the palette, every section is the output of a command (the `cli` string) with an exit status.
// All words come from the page data and `ui`; this file holds none of its own.
import './style.css';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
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
  WizardState,
} from '../../data.ts';
import type { AppScreenId, LayoutProps } from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../../parts/index.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';

type ConceptProps = LayoutProps;

const Ctx = createContext<ConceptProps | null>(null);
const useC = (): ConceptProps => {
  const c = useContext(Ctx);
  if (!c) throw new Error('c02 context');
  return c;
};

const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

// ------------------------------------------------------------------------------------------------ small parts

function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="p-tag" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

function Exit({ bad }: { bad: boolean }) {
  return (
    <span className="p-exit" data-bad={bad ? 'true' : 'false'} aria-hidden="true">
      {bad ? '✗ 1' : '✓ 0'}
    </span>
  );
}

function Lnk({ item, primary }: { item: PageLink; primary?: boolean }) {
  const { href } = useC();
  if (item.screen === null)
    return (
      <span className="p-link" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={primary ? 'p-btn p-btn--primary' : 'p-link'} to={href(item.screen)}>
      {primary ? null : <span aria-hidden="true">↳ </span>}
      {item.label}
    </Link>
  );
}

/** One section: the command that made it (dim), its title with exit status, then the output. */
function Out({
  head,
  title,
  count,
  cli,
  bad = false,
  tone,
  className = '',
  children,
}: {
  head?: SectionHead;
  title?: string;
  count?: number | null;
  cli?: string | null;
  bad?: boolean;
  tone?: Tone | undefined;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const t = head?.title ?? title ?? '';
  const n = head ? head.count : (count ?? null);
  const c = head ? head.cli : (cli ?? null);
  return (
    <section
      className={`p-out ${className}`}
      aria-labelledby={id}
      data-bad={bad ? 'true' : 'false'}
      data-tone={tone}
    >
      <div className="p-out__head">
        {c ? (
          <p className="p-echo">
            <span aria-hidden="true">❯</span> <code>{c}</code>
          </p>
        ) : null}
        <h2 id={id} tabIndex={-1}>
          <Exit bad={bad} />
          <span className="p-out__title">{t}</span>
          {n === null ? null : <span className="p-count">{n}</span>}
        </h2>
      </div>
      {head?.hint ? <p className="p-hint">{head.hint}</p> : null}
      <div className="p-out__body">{children}</div>
    </section>
  );
}

function MeterBar({ m }: { m: Meter }) {
  const p = Math.max(0, Math.min(100, m.percent ?? 0));
  const level = (m.percent ?? 0) >= 100 ? 'problem' : p >= 85 ? 'warn' : 'ok';
  return (
    <div className="p-meter" data-level={level}>
      <span className="p-meter__label">{m.label}</span>
      <span
        className="p-meter__bar"
        role="img"
        aria-label={`${m.label}: ${m.text}`}
        style={{ '--p': `${p}%` } as CSSProperties}
      >
        <span className="p-meter__on" aria-hidden="true">
          {'█'.repeat(90)}
        </span>
        <span className="p-meter__off" aria-hidden="true">
          {'░'.repeat(90)}
        </span>
      </span>
      <span className="p-meter__text">{m.text}</span>
    </div>
  );
}

function Tiles({ tiles, big }: { tiles: readonly Tile[]; big?: boolean }) {
  return (
    <dl className="p-tiles" data-big={big ? 'true' : 'false'}>
      {tiles.map((t) => (
        <div key={t.id} className="p-tile" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="p-tile__v">
            <strong>{t.value}</strong>
            {t.unit ? <span>{t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="p-tile__n">{t.note}</dd> : null}
          {t.link ? (
            <dd className="p-tile__l">
              <Lnk item={t.link} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="p-chips">
      {chips.map((c) => (
        <span key={c.id} className="p-chip">
          <button type="button" aria-pressed={c.current}>
            {c.label}
            {c.count === null ? null : <span className="p-chip__n">{c.count}</span>}
          </button>
          {c.cli ? <code className="p-chip__cli">{c.cli}</code> : null}
        </span>
      ))}
    </div>
  );
}

function Segments({
  label,
  options,
}: {
  label: string;
  options: readonly { id: string; label: string; current: boolean }[];
}) {
  return (
    <div role="group" aria-label={label} className="p-seg">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.current}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A real table that stacks on a phone: every cell carries its column name. */
function Tbl({
  caption,
  columns,
  rows,
  rowKey,
  rowTone,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowTone?: (i: number) => Tone | undefined;
}) {
  return (
    <table className="p-table">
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
          <tr key={rowKey(i)} data-tone={rowTone?.(i)}>
            {cells.map((cell, j) =>
              j === 0 ? (
                <th key={columns[j]?.id ?? j} scope="row" data-label={columns[j]?.label}>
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
  );
}

function Facts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="p-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// ------------------------------------------------------------------------------------------------ the command line

interface Entry {
  id: string;
  label: string;
  hint: string;
  path: string;
  href: string | null;
}

function CommandLine({ prompt }: { prompt: string[] }) {
  const { nav, ui } = useC();
  const go = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const sep = ui.shell.placeSeparator;

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = nav.commands.map((c) => ({
      id: `c-${c.id}`,
      label: c.label,
      hint: c.hint,
      path: c.realPath,
      href: c.href,
    }));
    for (const a of nav.areas)
      for (const s of a.sub)
        list.push({
          id: `s-${a.id}-${s.id}`,
          label: `${a.label} ${sep} ${s.label}`,
          hint: s.cli ?? '',
          path: s.realPath,
          href: s.href,
        });
    return list;
  }, [nav, sep]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const hit = t
      ? entries.filter((e) => `${e.label} ${e.path} ${e.hint}`.toLowerCase().includes(t))
      : entries.slice(0, 10);
    return hit.slice(0, 10);
  }, [entries, q]);

  useEffect(() => {
    setAt(0);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === 'j' || e.key === 'k') {
        const heads = Array.from(
          document.querySelectorAll<HTMLElement>('.c02 .p-out__head h2'),
        );
        if (heads.length === 0) return;
        const cur = heads.findIndex((h) => h === document.activeElement);
        const next =
          e.key === 'j' ? Math.min(heads.length - 1, cur + 1) : Math.max(0, cur - 1);
        heads[next]?.focus();
        heads[next]?.scrollIntoView({ block: 'center' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const run = (e: Entry | undefined) => {
    if (!e || e.href === null) return;
    setOpen(false);
    setQ('');
    input.current?.blur();
    go(e.href);
  };

  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setAt((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(shown[at]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQ('');
      input.current?.blur();
    }
  };

  return (
    <div
      className="p-cmd__box"
      ref={box}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div className="p-cmd__line">
        <span className="p-path">
          {prompt.map((s, i) => (
            <span key={`${s}-${i}`} className="p-path__seg" data-i={i}>
              {s}
            </span>
          ))}
        </span>
        <span className="p-cmd__go" aria-hidden="true">
          ❯
        </span>
        <span className="p-cmd__field">
          <input
            ref={input}
            className="p-cmd__input"
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && shown[at] ? `${listId}-${at}` : undefined}
            aria-label={ui.shell.commandsTitle}
            placeholder={ui.shell.commandsSearch}
            value={q}
            autoComplete="off"
            spellCheck={false}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onKeyDown={onKey}
          />
          <span className="p-caret" aria-hidden="true" />
        </span>
        <kbd className="p-cmd__kbd">{ui.shell.paletteHint}</kbd>
        <ul className="p-cmd__keys" aria-hidden="true">
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
      </div>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="p-pal"
          aria-label={ui.shell.commandsTitle}
        >
          {shown.length === 0 ? (
            <li className="p-pal__none">{ui.shell.commandsEmpty}</li>
          ) : null}
          {shown.map((e, i) => (
            <li
              key={e.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === at}
              aria-disabled={e.href === null ? 'true' : undefined}
              data-active={i === at ? 'true' : 'false'}
              onMouseDown={(ev) => {
                ev.preventDefault();
                run(e);
              }}
              onMouseEnter={() => setAt(i)}
            >
              <span className="p-pal__label">
                <span aria-hidden="true">❯</span> {e.label}
              </span>
              <code>{e.hint.startsWith('crsp') ? e.hint : e.path}</code>
              {e.hint.startsWith('crsp') ? null : <small>{e.hint}</small>}
              {e.href === null ? <small>{ui.shell.notBuilt}</small> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ the frame

function Frame({ children }: { children: ReactNode }) {
  const p = useC();
  const { nav, ui, data, screen } = p;
  const [menu, setMenu] = useState(false);
  const h = nav.header;
  const head = data.pages[screen];
  const prompt = useMemo(() => {
    const segs = [ui.product, nav.area.label];
    const sub = nav.sub.find((s) => s.current);
    if (sub) segs.push(sub.label);
    for (const c of nav.trail) {
      if (!segs.includes(c.label)) segs.push(c.label);
    }
    return segs;
  }, [nav, ui.product]);

  const entry = (item: { href: string | null; label: string; current: boolean }) =>
    item.href === null ? (
      <span className="p-nav__item" aria-disabled="true">
        {item.label}
      </span>
    ) : (
      <Link
        className="p-nav__item"
        to={item.href}
        aria-current={item.current ? 'page' : undefined}
        onClick={() => setMenu(false)}
      >
        {item.label}
      </Link>
    );

  return (
    <div className="c02" data-screen={screen}>
      <header className="p-top">
        <span className="p-top__product">
          <span aria-hidden="true">▍</span>
          {h.product}
        </span>
        <span className="p-top__state">
          <Tag tone="ok">{h.status}</Tag>
          <span className="p-live">
            <span className="p-live__dot" aria-hidden="true">
              ●
            </span>{' '}
            {h.live}
          </span>
        </span>
        <span className="p-top__user">
          <span>{h.login}</span> <span className="p-top__role">{h.role}</span>
        </span>
      </header>

      <div className="p-menubar">
        <button
          type="button"
          className="p-menubtn"
          aria-expanded={menu}
          aria-controls="p-menu"
          onClick={() => setMenu((o) => !o)}
        >
          <span aria-hidden="true">{menu ? '✕' : '☰'}</span>{' '}
          {menu ? ui.shell.menuClose : `${ui.shell.menuHere}: ${nav.area.label}`}
        </button>
      </div>

      <div className="p-cmd">
        <CommandLine prompt={prompt} />
      </div>

      <div id="p-menu" className="p-menu" data-open={menu ? 'true' : 'false'}>
        <nav className="p-nav" aria-label={ui.shell.areas}>
          <ul>
            {nav.areas.map((a) => (
              <li key={a.id}>{entry(a)}</li>
            ))}
          </ul>
        </nav>
        {nav.sub.length > 0 ? (
          <nav className="p-nav p-nav--sub" aria-label={nav.subLabel}>
            <ul>
              {nav.sub.map((s) => (
                <li key={s.id}>{entry(s)}</li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      <main id="screen" tabIndex={-1} className="p-main">
        <div className="p-page">
          {nav.trail.length > 0 ? (
            <nav aria-label={ui.shell.youAreHere} className="p-trail">
              <ol>
                {nav.trail.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {c.href ? (
                      <Link to={c.href}>{c.label}</Link>
                    ) : (
                      <span
                        aria-current={i === nav.trail.length - 1 ? 'page' : undefined}
                      >
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <div className="p-title">
            {head.cli ? (
              <p className="p-echo p-echo--page">
                <span aria-hidden="true">❯</span> <code>{head.cli}</code>
              </p>
            ) : null}
            <h1>{head.title}</h1>
            {head.lead ? <p className="p-lead">{head.lead}</p> : null}
          </div>
          {children}
        </div>
      </main>

      <footer className="p-foot">
        <ul className="p-keys" aria-label={ui.shell.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
        <p className="p-foot__asof">
          {ui.asOfLabel} {data.asOf}
        </p>
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ timeline

const at = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="p-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': at(s.start, t),
          '--len': at(Math.max(end - s.start, 2), t),
        } as CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
      <span className="p-span__t"> {s.label}</span>
    </span>
  );
}

function TimelineOut({ t }: { t: Timeline }) {
  return (
    <Out head={t.section} className="p-out--chart">
      <div className="p-chart" role="img" aria-label={t.label}>
        <div className="p-chart__axis">
          {t.ticks.map((x) => (
            <span key={x.minute} style={{ '--at': at(x.minute, t) } as CSSProperties}>
              {x.label}
            </span>
          ))}
          <span
            className="p-chart__now"
            style={{ '--at': at(t.nowMinute, t) } as CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="p-chart__m">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="p-chart__row">
                <span className="p-chart__label">{slot.label}</span>
                <span className="p-chart__track">
                  <span
                    className="p-chart__line"
                    style={{ '--at': at(t.nowMinute, t) } as CSSProperties}
                  />
                  {slot.spans.map((s) => (
                    <Span key={s.id} s={s} t={t} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="p-legend">
        <span>{t.legendTitle}:</span>{' '}
        {t.legend.map((l) => (
          <span key={l.state} className="p-legend__i" data-state={l.state}>
            {l.glyph} {l.word}
          </span>
        ))}
      </p>
      <p className="p-hint">{t.hint}</p>
      <details className="p-details">
        <summary>{t.showAsTable}</summary>
        <Tbl
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Out>
  );
}

// ------------------------------------------------------------------------------------------------ screens

function NeedsYouOut() {
  const { data, ui, href, nav } = useC();
  const doctor = nav.areas.find((a) => a.id === 'doctor');
  const n = data.needsYou.length;
  return (
    <>
      <Out
        title={ui.sections.needsYou}
        count={n}
        bad={n > 0}
        tone="warn"
        className="p-out--need"
      >
        {n === 0 ? (
          <p>{ui.empty.needsYou}</p>
        ) : (
          <ul className="p-need">
            {data.needsYou.map((x) => (
              <li key={x.id}>
                <Tag tone="warn">{ui.shell.needsYou}</Tag>
                <span className="p-need__t">{x.text}</span>
                <Link className="p-btn" to={href(x.screen)}>
                  {x.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Out>
      <Out
        title={ui.sections.doctor}
        count={data.findings.length}
        cli={doctor?.cli ?? null}
        bad={data.findings.some((f) => f.severity === 'problem')}
      >
        {data.findings.length === 0 ? (
          <p>{ui.empty.findings}</p>
        ) : (
          <ul className="p-finds">
            {data.findings.map((f) => {
              const tone: Tone =
                f.severity === 'problem'
                  ? 'problem'
                  : f.severity === 'needs-you'
                    ? 'warn'
                    : 'info';
              return (
                <li key={f.id}>
                  <Tag tone={tone}>{ui.severity[f.severity]}</Tag>
                  <strong>{f.title}</strong>
                  <span className="p-finds__t">{f.text}</span>
                  <span className="p-finds__fix">
                    <span aria-hidden="true">↳</span> {f.fix}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Out>
    </>
  );
}

function Overview() {
  const { data, ui } = useC();
  const o = data.overview;
  return (
    <div className="p-cols">
      <div className="p-col p-col--main">
        <Out title={ui.sections.pool} className="p-out--tiles">
          <Tiles tiles={o.countTiles} big />
        </Out>
        <Out head={o.bestNext} className="p-out--best">
          <p className="p-best__line">{o.bestNext.line}</p>
          <p className="p-best__saves">{o.bestNext.saves}</p>
          <Lnk item={o.bestNext.link} primary />
        </Out>
        <Out
          head={o.machines}
          bad={data.machines.some((m) => m.overBudget || m.state === 'offline')}
        >
          {o.machines.cards.length === 0 ? (
            <p>
              {o.machines.empty} <Lnk item={o.machines.addLink} />
            </p>
          ) : (
            <ul className="p-cards">
              {o.machines.cards.map((c) => {
                const m = data.machines.find((x) => x.id === c.machineId);
                const tone: Tone | null =
                  m?.state === 'offline'
                    ? 'problem'
                    : m?.overBudget || m?.state === 'drained'
                      ? 'warn'
                      : null;
                return (
                  <li key={c.machineId} className="p-card" data-tone={tone ?? undefined}>
                    <h3>
                      <span className="p-card__t">{c.title}</span>
                      {c.status && tone ? <Tag tone={tone}>{c.status}</Tag> : null}
                    </h3>
                    <MeterBar m={c.cpu} />
                    <MeterBar m={c.memory} />
                    <p className="p-card__run">{c.running}</p>
                    <Lnk item={c.link} />
                  </li>
                );
              })}
            </ul>
          )}
        </Out>
        <TimelineOut t={o.timeline} />
      </div>
      <div className="p-col p-col--side">
        <NeedsYouOut />
        <Out title={ui.sections.savings} className="p-out--save">
          <Tiles tiles={o.savingsTiles} />
        </Out>
        <Out head={o.nextToStart}>
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="p-next">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code>
                  <Tag tone={r.tone}>{r.status}</Tag>
                  <span className="p-next__w">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <Lnk item={o.nextToStart.link} />
        </Out>
        <Out head={o.routing}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="p-labels">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <Lnk item={o.routing.link} />
        </Out>
      </div>
    </div>
  );
}

function Machines() {
  const { data, href, ui } = useC();
  const m = data.machinesList;
  const bad = data.machines.some((x) => x.overBudget || x.state === 'offline');
  const toneOf = (id: string): Tone | undefined => {
    const x = data.machines.find((y) => y.id === id);
    if (!x) return undefined;
    return x.state === 'offline'
      ? 'problem'
      : x.overBudget || x.state === 'drained'
        ? 'warn'
        : undefined;
  };
  return (
    <div className="p-cols">
      <div className="p-col p-col--main">
        <Out head={m.section} bad={bad}>
          <div className="p-tools">
            <label className="p-search">
              <span aria-hidden="true">/</span>
              <span className="kit-sr">{m.search}</span>
              <input type="search" placeholder={m.search} />
            </label>
            <Chips label={m.chips.label} chips={m.chips.chips} />
          </div>
          <p className="p-count-text">{m.countText}</p>
          {m.rows.length === 0 ? (
            <p>{m.empty}</p>
          ) : (
            <Tbl
              caption={m.caption}
              columns={m.columns}
              rowKey={(i) => m.rows[i]!.id}
              rowTone={(i) => toneOf(m.rows[i]!.id)}
              rows={m.rows.map((r) => {
                const tone = toneOf(r.id);
                return [
                  <Link key="l" to={href('machine')}>
                    {r.name}
                  </Link>,
                  r.system,
                  r.pool,
                  r.budget,
                  <Tag key="s" tone={tone ?? (r.state === 'Offline' ? 'problem' : 'ok')}>
                    {r.state}
                  </Tag>,
                  <Lnk key="a" item={r.action} />,
                ];
              })}
            />
          )}
        </Out>
        <p className="p-primary">
          <Lnk item={m.primary} primary />
        </p>
      </div>
    </div>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return <Facts rows={b.rows} />;
    case 'text':
      return <p className={b.muted ? 'p-hint' : undefined}>{b.text}</p>;
    case 'tiles':
      return <Tiles tiles={b.tiles} />;
    case 'table':
      return (
        <Tbl
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="p-field">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="p-opt">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small>{o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="p-input">
          <span className="p-input__l">{b.label}</span>
          <span className="p-input__r">
            <input type="text" defaultValue={b.value} size={8} />
            {b.unit ? <span>{b.unit}</span> : null}
          </span>
          {b.help ? <small>{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="p-opt p-opt--switch">
          <input type="checkbox" role="switch" defaultChecked={b.on} />
          <span>
            {b.label}
            <small>{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="p-opt">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small>{b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <button type="button" className={b.danger ? 'p-btn p-btn--danger' : 'p-btn'}>
          {b.label}
        </button>
      );
  }
}

function MachineScreen() {
  const { data } = useC();
  const m = data.machinePage;
  const mach = data.machines.find((x) => x.id === m.machineId);
  return (
    <div className="p-cols p-cols--index">
      <aside
        className="p-col p-col--side p-index"
        aria-label={m.sections.map((s) => s.title).join(', ')}
      >
        <p className="p-index__who">
          <span aria-hidden="true">❯</span> {mach?.name}
        </p>
        <ol>
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#p-${s.id}`}>
                <span className="p-index__n">{i + 1}</span> {s.title}
              </a>
            </li>
          ))}
        </ol>
      </aside>
      <div className="p-col p-col--main">
        <p className="p-stop">
          <button type="button" className="p-btn p-btn--danger">
            {m.stop}
          </button>
          <span className="p-hint">{m.hint}</span>
        </p>
        {m.sections.map((s) => (
          <div key={s.id} id={`p-${s.id}`} className="p-anchor">
            <Out title={s.title} bad={s.id.includes('remove')} className="p-out--form">
              <div className="p-blocks">
                {s.blocks.map((b, i) => (
                  <BlockView key={`${s.id}-${i}`} b={b} />
                ))}
              </div>
            </Out>
          </div>
        ))}
        <p className="p-save">
          <span className="p-hint">{m.saveBar.unsaved}</span>
          <button type="button" className="p-btn" disabled>
            {m.saveBar.cancel}
          </button>
          <button type="button" className="p-btn p-btn--primary" disabled>
            {m.saveBar.save}
          </button>
        </p>
      </div>
    </div>
  );
}

function PoolScreen() {
  const { data, href, ui } = useC();
  const o = data.pool;
  return (
    <>
      <Out title={ui.sections.pool} className="p-out--tiles">
        <Tiles tiles={o.tiles} big />
      </Out>
      <div className="p-cols p-cols--wide">
        <div className="p-col p-col--main">
          <Out head={o.queuePlan} bad={o.queuePlan.rows.some((r) => r.needsYou)}>
            <Lnk item={o.queuePlan.link} />
            {o.queuePlan.rows.length === 0 ? (
              <p>{o.queuePlan.empty}</p>
            ) : (
              <Tbl
                caption={o.queuePlan.caption}
                columns={o.queuePlan.columns}
                rowKey={(i) => o.queuePlan.rows[i]!.id}
                rowTone={(i) => (o.queuePlan.rows[i]!.needsYou ? 'warn' : undefined)}
                rows={o.queuePlan.rows.map((r) => [
                  r.position,
                  <>
                    <code>{r.job}</code>
                    <small className="p-sub">
                      {r.repository} {r.runId}
                    </small>
                  </>,
                  <>
                    <span>{r.why}</span>
                    {r.needsYou ? <Tag tone="warn">{r.needsYou}</Tag> : null}
                  </>,
                  r.start,
                  r.place,
                ])}
              />
            )}
          </Out>
        </div>
        <div className="p-col p-col--side">
          <Out head={o.running}>
            {o.running.rows.length === 0 ? (
              <p>{o.running.empty}</p>
            ) : (
              <Tbl
                caption={o.running.caption}
                columns={o.running.columns}
                rowKey={(i) => o.running.rows[i]!.id}
                rows={o.running.rows.map((r) => [
                  <Link key="l" to={href('jobs')}>
                    {r.job}
                  </Link>,
                  r.place,
                  <Tag key="s" tone={r.tone}>
                    {r.state}
                  </Tag>,
                  r.timer,
                ])}
              />
            )}
          </Out>
          <Out head={o.routing}>
            {o.routing.rows.length === 0 ? (
              <p>{o.routing.empty}</p>
            ) : (
              <Tbl
                caption={o.routing.caption}
                columns={o.routing.columns}
                rowKey={(i) => o.routing.rows[i]!.label}
                rows={o.routing.rows.map((r) => [
                  <code key="c">{r.label}</code>,
                  r.jobs,
                  r.runners,
                ])}
              />
            )}
          </Out>
        </div>
      </div>
    </>
  );
}

function JobsScreen() {
  const { data, ui } = useC();
  const j = data.jobsList;
  return (
    <>
      <Out head={j.section} bad={j.rows.some((r) => r.tone === 'problem')}>
        <div className="p-tools">
          <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
          <Segments label={j.view.label} options={j.view.options} />
        </div>
        <label className="p-search p-search--wide">
          <span aria-hidden="true">/</span>
          <span className="kit-sr">{j.search.label}</span>
          <input type="search" placeholder={j.search.placeholder} />
        </label>
        <details className="p-details" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="p-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="p-select">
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
        <p className="p-count-text">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <Tbl
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rowTone={(i) => (j.rows[i]!.tone === 'problem' ? 'problem' : undefined)}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <small className="p-sub">
                  {r.repository} {r.runId}
                </small>
              </>,
              <Tag key="s" tone={r.tone}>
                {r.status}
              </Tag>,
              r.machine,
              r.start,
              r.why ? <span className="p-why">{r.why}</span> : '—',
            ])}
          />
        )}
        <p className="p-hint">{j.footer}</p>
        <p>
          <button type="button" className="p-btn">
            {j.export}
          </button>
        </p>
      </Out>
    </>
  );
}

function RepositoriesScreen() {
  const { data, ui } = useC();
  const r = data.repoSetup;
  return (
    <>
      <Out title={ui.sections.pool} className="p-out--tiles">
        <Tiles tiles={r.tiles} big />
      </Out>
      <p className="p-note">
        <span aria-hidden="true">●</span> <span>{r.note.text}</span>
        <button type="button" className="p-btn">
          {r.note.action}
        </button>
      </p>
      <div className="p-cols p-cols--wide">
        <div className="p-col p-col--main">
          {r.groups.map((g) =>
            g.rows.length === 0 && g.id === 'needs-you' ? null : (
              <Out
                key={g.id}
                head={g.section}
                bad={g.id === 'needs-you' && g.rows.length > 0}
                tone={g.id === 'needs-you' ? 'warn' : undefined}
              >
                {g.action ? (
                  <p>
                    <button
                      type="button"
                      className="p-btn"
                      disabled
                      title={g.action.locked ?? undefined}
                    >
                      {g.action.label}
                    </button>
                  </p>
                ) : null}
                {g.rows.length === 0 ? (
                  <p>{g.empty}</p>
                ) : (
                  <ul className="p-ticks">
                    {g.rows.map((row) => (
                      <li key={row.id}>
                        <label className="p-opt">
                          <input type="checkbox" disabled={row.locked !== null} />
                          <span>
                            <code>{row.name}</code>
                            {row.aside ? <small>{row.aside}</small> : null}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </Out>
            ),
          )}
          <p className="p-save">
            <span className="p-hint">{r.actionBar.selected}</span>
            <button type="button" className="p-btn">
              {r.actionBar.add}
            </button>
            <button
              type="button"
              className="p-btn p-btn--primary"
              disabled
              title={r.actionBar.locked}
            >
              {r.actionBar.primary}
            </button>
          </p>
        </div>
        <div className="p-col p-col--side">
          <Out head={r.githubApp}>
            <Facts rows={r.githubApp.facts} />
          </Out>
          <Out head={r.switchPane}>
            <p>{r.switchPane.text}</p>
            <p>
              <button type="button" className="p-btn">
                {r.switchPane.button}
              </button>
            </p>
          </Out>
        </div>
      </div>
    </>
  );
}

function SuggestionsScreen() {
  const { data } = useC();
  const s = data.suggestions;
  return (
    <Out head={s.section}>
      <div className="p-tools">
        <Segments label={s.views.label} options={s.views.options} />
        <Chips label={s.projects.label} chips={s.projects.chips} />
      </div>
      {s.rows.length === 0 ? (
        <p>{s.empty}</p>
      ) : (
        <Tbl
          caption={s.caption}
          columns={s.columns}
          rowKey={(i) => s.rows[i]!.id}
          rows={s.rows.map((r) => [
            <span key="r" className="p-rank">
              {r.rank}
            </span>,
            <>
              <strong>{r.title}</strong>
              <small className="p-sub p-sub--fix">
                <span aria-hidden="true">↳</span> {r.fixLabel} {r.fix}
              </small>
            </>,
            <Tag
              key="s"
              tone={r.sure === 'sure' ? 'ok' : r.sure === 'likely' ? 'info' : 'off'}
            >
              {r.sure}
            </Tag>,
            r.saves,
            r.who,
          ])}
        />
      )}
      <p className="p-primary">
        <button type="button" className="p-btn p-btn--primary">
          {s.primary}
        </button>
      </p>
    </Out>
  );
}

const PROG_TONE: Record<string, Tone> = {
  done: 'ok',
  active: 'info',
  later: 'off',
  failed: 'problem',
};
const PROG_GLYPH: Record<string, string> = {
  done: '✓',
  active: '◐',
  later: '○',
  failed: '✕',
};

function AddMachine() {
  const { data, ui, wizardState, wizardHref } = useC();
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const [sys, setSys] = useState<keyof typeof w.joinCommand>(w.systems[0]?.id ?? 'linux');
  const showForm = st.current <= 1 || st.current === 3;
  return (
    <>
      <nav aria-label={w2.stateLabel} className="p-states">
        <ul>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
                data-state={k}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Out title={w2.steps} bad={st.id === 'failed'}>
        <ol className="p-steps">
          {w.steps.map((s, i) => (
            <li
              key={s.id}
              aria-current={i === st.current ? 'step' : undefined}
              data-st={i < st.current ? 'done' : i === st.current ? 'now' : 'later'}
              data-bad={i === st.current && st.id === 'failed' ? 'true' : 'false'}
            >
              <span className="p-steps__n" aria-hidden="true">
                {i < st.current ? '✓' : i + 1}
              </span>
              <strong>{s.name}</strong>
              <span className="p-steps__l">{s.line}</span>
            </li>
          ))}
        </ol>
        <p className="p-state-line" data-state={st.id}>
          <Tag
            tone={
              st.id === 'failed'
                ? 'problem'
                : st.id === 'done'
                  ? 'ok'
                  : st.id === 'running'
                    ? 'info'
                    : 'off'
            }
          >
            {st.label}
          </Tag>
          <span>{st.line}</span>
        </p>
      </Out>
      <div className="p-cols p-cols--wide">
        <div className="p-col p-col--main">
          {showForm ? (
            <>
              <Out title={w2.system} className="p-out--form">
                <fieldset className="p-field p-field--row">
                  <legend className="kit-sr">{w2.system}</legend>
                  {w.systems.map((s) => (
                    <label key={s.id} className="p-opt p-opt--pick">
                      <input
                        type="radio"
                        name="p-system"
                        checked={sys === s.id}
                        onChange={() => setSys(s.id)}
                      />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </fieldset>
              </Out>
              <Out title={w2.how} className="p-out--form">
                <fieldset className="p-field p-field--row">
                  <legend className="kit-sr">{w2.how}</legend>
                  {w.methods.map((m, i) => (
                    <label key={m.id} className="p-opt p-opt--pick">
                      <input type="radio" name="p-how" defaultChecked={i === 0} />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </fieldset>
              </Out>
              <Out title={w2.command}>
                <pre className="p-term">
                  <span aria-hidden="true">$ </span>
                  {w.joinCommand[sys]}
                </pre>
                <p className="p-code">
                  <span>{w2.oneTimeCode}</span> <code>{w.oneTimeCode}</code>
                </p>
                <p className="p-hint">{w.codeLine}</p>
              </Out>
            </>
          ) : null}
        </div>
        <div className="p-col p-col--side">
          <Out title={w2.live} bad={st.id === 'failed'} className="p-out--live">
            <ol className="p-prog" data-state={st.id}>
              {st.progress.map((q) => (
                <li key={q.name} data-status={q.status}>
                  <span className="p-prog__g" aria-hidden="true">
                    {PROG_GLYPH[q.status]}
                  </span>
                  <Tag tone={PROG_TONE[q.status] ?? 'off'}>{q.name}</Tag>
                </li>
              ))}
            </ol>
            <p className="p-save p-save--tight">
              <button
                type="button"
                className="p-btn p-btn--primary"
                disabled={st.id === 'running'}
                aria-busy={st.id === 'running'}
              >
                {st.primary}
              </button>
              {st.stop ? (
                <button type="button" className="p-btn p-btn--danger">
                  {st.stop}
                </button>
              ) : null}
            </p>
            <p className="p-hint">{w2.nothingChanged}</p>
          </Out>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ shared parts

/** The props a shared part needs, from the layout's own props. */
const envOf = (p: ConceptProps): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.graph,
  useGraphClock: p.useGraphClock,
  href: p.href,
});

/** The output of a command: a soft surface around a shared part, which draws its own title. */
function PartOut({ children }: { children: ReactNode }) {
  return <section className="p-out p-part">{children}</section>;
}

function RunScreen() {
  const p = useC();
  const [q] = useSearchParams();
  return (
    <PartOut>
      <StepBoard
        env={envOf(p)}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="c02-board-run"
      />
    </PartOut>
  );
}

/** A runner: its board, and the board of its machine (one lane per runner of the machine). */
function RunnerScreen() {
  const p = useC();
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={envOf(p)}>
      <PartOut>
        <StepBoard env={envOf(p)} scope="runner" subject={runner} id="c02-board-runner" />
      </PartOut>
      <PartOut>
        <StepBoard
          env={envOf(p)}
          scope="machine"
          subject={machine}
          id="c02-board-machine"
        />
      </PartOut>
    </PartsLive>
  );
}

// ------------------------------------------------------------------------------------------------ settings > UX

/** The colours of a swatch: CSS variables that carry data values (the theme's own colours). */
const swatchVars = (v: ThemeVars): CSSProperties =>
  ({
    '--sw-0': v['bg-0'],
    '--sw-1': v['bg-1'],
    '--sw-2': v.accent,
    '--sw-3': v.ok,
    '--sw-4': v.waiting,
    '--sw-5': v.problem,
  }) as CSSProperties;

function Swatch({ v, word }: { v: ThemeVars; word: string }) {
  return (
    <span className="p-sw" style={swatchVars(v)}>
      <span className="p-sw__word">{word}</span>
      <span className="p-sw__chips" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

/** A small live preview of a layout in the theme in force: a prompt line, then output with three coloured segments. */
function Preview() {
  return (
    <span className="p-pv" aria-hidden="true">
      <span className="p-pv__cmd">
        <b>❯</b> ▁▁▁▁▁▁▁▁
      </span>
      <span className="p-pv__segs">
        <i />
        <i />
        <i />
      </span>
      <span className="p-pv__out">
        <b>✓ 0</b> ▒▒▒▒▒▒▒▒
      </span>
      <span className="p-pv__out">
        <b>✓ 0</b> ░░░░░░░░
      </span>
    </span>
  );
}

function UxScreen() {
  const { data, ui } = useC();
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  return (
    <>
      <Out head={u.layout}>
        <p className="p-hint">{u.layout.help}</p>
        <ul className="p-uxlayouts">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="p-uxcard"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview />
                  <span className="p-uxcard__name">
                    {current ? '✓ ' : ''}
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </span>
                  <span className="p-hint">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Out>
      <Out head={u.theme}>
        <fieldset className="p-uxfield">
          <legend className="p-sr">{u.theme.title}</legend>
          <p className="p-hint">{u.theme.help}</p>
          <ul className="p-uxthemes">
            {themes.map((t) => (
              <li key={t.id}>
                <label className="p-uxtheme">
                  <input
                    type="radio"
                    name="ux-theme"
                    value={t.id}
                    checked={prefs.theme === t.id}
                    onChange={() => prefs.setTheme(t.id)}
                  />
                  <span className="p-uxtheme__name">{t.name}</span>
                  <Swatch v={t.set.dark} word={u.sides.dark} />
                  <Swatch v={t.set.light} word={u.sides.light} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Out>
      <div className="p-uxrow">
        <Out title={u.graphs.label}>
          <fieldset className="p-uxfield">
            <legend className="p-sr">{u.graphs.label}</legend>
            <p className="p-hint">{u.graphs.help}</p>
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="p-uxopt">
                <input
                  type="radio"
                  name="ux-graphs"
                  value={c.value}
                  checked={prefs.graphs === c.value}
                  onChange={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                />
                {c.label}
              </label>
            ))}
          </fieldset>
        </Out>
        <Out title={u.textSize.label}>
          <fieldset className="p-uxfield">
            <legend className="p-sr">{u.textSize.label}</legend>
            <p className="p-hint">{u.textSize.help}</p>
            {TEXT_SIZE_STEPS.map((n) => (
              <label key={n} className="p-uxopt">
                <input
                  type="radio"
                  name="ux-text"
                  value={n}
                  checked={prefs.textSize === n}
                  onChange={() => prefs.setTextSize(n)}
                />
                {n}%
              </label>
            ))}
          </fieldset>
        </Out>
        <Out title={u.mode.label}>
          <fieldset className="p-uxfield">
            <legend className="p-sr">{u.mode.label}</legend>
            <p className="p-hint">{u.mode.help}</p>
            {u.mode.choices.map((c) => (
              <label key={c.value} className="p-uxopt">
                <input
                  type="radio"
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
                />
                {c.label}
              </label>
            ))}
          </fieldset>
        </Out>
      </div>
    </>
  );
}

const BODIES: Record<AppScreenId, () => ReactNode> = {
  ux: () => <UxScreen />,
  run: () => <RunScreen />,
  runner: () => <RunnerScreen />,
  overview: () => <Overview />,
  machines: () => <Machines />,
  machine: () => <MachineScreen />,
  pool: () => <PoolScreen />,
  jobs: () => <JobsScreen />,
  repositories: () => <RepositoriesScreen />,
  suggestions: () => <SuggestionsScreen />,
  'add-machine': () => <AddMachine />,
};

export default function Prompt(props: ConceptProps) {
  return (
    <Ctx.Provider value={props}>
      <Frame>{BODIES[props.screen]()}</Frame>
    </Ctx.Provider>
  );
}
