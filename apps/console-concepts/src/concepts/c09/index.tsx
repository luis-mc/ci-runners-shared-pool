// Concept 09, Command Deck (LOOK76, range free). The menu becomes a 56 px glyph rail; `:` opens a command
// palette, `/` filters the page, `?` lists the keys, j and k move between panels. A breadcrumb line says where
// you are. On a phone a bottom bar holds four places and a sheet for the rest. Every control also has a
// pointer path. All words come from ConceptProps (data.ts).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import type { ConceptProps, ScreenId } from '../../screens.ts';
import {
  AddMachine,
  MachineScreen,
  Machines,
  Jobs,
  Overview,
  Repositories,
} from './screens.tsx';
import type { SP } from './screens.tsx';

const GLYPH: Record<ScreenId, string> = {
  overview: '◉',
  machines: '▣',
  machine: '▢',
  jobs: '≡',
  repositories: '⎇',
  'add-machine': '+',
};

const RAIL: readonly ScreenId[] = [
  'overview',
  'machines',
  'jobs',
  'repositories',
  'add-machine',
];
const BAR: readonly ScreenId[] = ['overview', 'machines', 'jobs', 'repositories'];
const FILTERED: readonly ScreenId[] = ['machines', 'jobs', 'repositories'];

interface Command {
  id: string;
  glyph: string;
  label: string;
  hint: string;
  screen: ScreenId;
  /** The panel to focus after the screen opens. */
  target?: string | undefined;
}

function typing(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return (
    !!t &&
    (t.tagName === 'INPUT' ||
      t.tagName === 'TEXTAREA' ||
      t.tagName === 'SELECT' ||
      t.isContentEditable)
  );
}

/** The place a screen belongs to in the rail and the bar. */
const placeOf = (s: ScreenId): ScreenId => (s === 'machine' ? 'machines' : s);

export default function CommandDeck(props: ConceptProps) {
  const { data, ui, screen, href, go, wizardHref, wizardState } = props;
  const [filter, setFilter] = useState('');
  const [palette, setPalette] = useState(false);
  const [keys, setKeys] = useState(false);
  const [more, setMore] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const keysWord = ui.review.keys.split(':')[0]!;

  // A new screen starts with no filter and focuses a panel the palette asked for.
  useEffect(() => {
    setFilter('');
  }, [screen]);
  useEffect(() => {
    if (!target) return;
    const el = document.getElementById(target);
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'start' });
      setTarget(null);
    }
  }, [target, screen]);

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = (Object.keys(ui.screens) as ScreenId[]).map((s) => ({
      id: `s-${s}`,
      glyph: GLYPH[s],
      label: ui.screens[s],
      hint: ui.headings[s],
      screen: s,
    }));
    list.push(
      {
        id: 'p-needs',
        glyph: '▲',
        label: ui.sections.needsYou,
        hint: ui.screens.overview,
        screen: 'overview',
        target: 'c09-needs',
      },
      {
        id: 'p-doctor',
        glyph: '✚',
        label: ui.sections.doctor,
        hint: ui.screens.overview,
        screen: 'overview',
        target: 'c09-doctor',
      },
      {
        id: 'p-next',
        glyph: '◌',
        label: ui.sections.nextToStart,
        hint: ui.screens.overview,
        screen: 'overview',
        target: 'c09-next',
      },
      {
        id: 'p-runners',
        glyph: '⚙',
        label: ui.sections.runners,
        hint: data.machineDetail.machine.name,
        screen: 'machine',
        target: 'c09-runners',
      },
      {
        id: 'p-caches',
        glyph: '◫',
        label: ui.sections.caches,
        hint: data.machineDetail.machine.name,
        screen: 'machine',
        target: 'c09-caches',
      },
    );
    data.machines.forEach((m) =>
      list.push({
        id: `m-${m.id}`,
        glyph: '▢',
        label: m.name,
        hint: `${ui.columns.machine} · ${ui.machineState[m.state]}`,
        screen: m.id === data.machineDetail.machine.id ? 'machine' : 'machines',
      }),
    );
    data.runners.forEach((r) =>
      list.push({
        id: `r-${r.id}`,
        glyph: '⚙',
        label: r.name,
        hint: ui.columns.runner,
        screen: r.machineId === data.machineDetail.machine.id ? 'machine' : 'machines',
        target: r.machineId === data.machineDetail.machine.id ? 'c09-runners' : undefined,
      }),
    );
    data.repositories.forEach((r) =>
      list.push({
        id: `g-${r.id}`,
        glyph: '⎇',
        label: r.fullName,
        hint: `${ui.columns.repository} · ${r.poolOn ? ui.poolOn : ui.poolOff}`,
        screen: 'repositories',
      }),
    );
    return list;
  }, [data, ui]);

  const run = useCallback(
    (c: Command) => {
      setPalette(false);
      setMore(false);
      if (c.screen !== screen) go(c.screen);
      setTarget(c.target ?? 'screen');
    },
    [go, screen],
  );

  const focusFilter = useCallback(() => {
    const el = document.getElementById('c09-filter') as HTMLInputElement | null;
    if (el) {
      el.focus();
      return true;
    }
    return false;
  }, []);

  // Keys: `:` palette, `/` filter, `?` keys, j and k panels. The shell keeps 1 to 6, [ ], g and m.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      if (palette || keys || more) return;
      if (e.key === ':') {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === '/') {
        e.preventDefault();
        if (!focusFilter()) setPalette(true);
      } else if (e.key === '?') {
        e.preventDefault();
        setKeys(true);
      } else if (e.key === 'j' || e.key === 'k') {
        const panels = Array.from(
          document.querySelectorAll<HTMLElement>('.c09 [data-c09-panel]'),
        );
        if (panels.length === 0) return;
        const i = panels.findIndex((p) => p.contains(document.activeElement));
        const n =
          e.key === 'j'
            ? Math.min(panels.length - 1, i + 1)
            : Math.max(0, i === -1 ? 0 : i - 1);
        panels[n]!.focus();
        panels[n]!.scrollIntoView({ block: 'nearest' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [palette, keys, more, focusFilter]);

  const sp: SP = { data, ui, href, wizardHref, wizardState, filter, setFilter };
  const body: Record<ScreenId, ReactElement> = {
    overview: <Overview {...sp} />,
    machines: <Machines {...sp} />,
    machine: <MachineScreen {...sp} />,
    jobs: <Jobs {...sp} />,
    repositories: <Repositories {...sp} />,
    'add-machine': <AddMachine {...sp} />,
  };
  const place = placeOf(screen);
  const crumbs: { label: string; to?: ScreenId }[] = [
    { label: ui.product, to: 'overview' },
  ];
  if (screen === 'machine' || screen === 'add-machine')
    crumbs.push({ label: ui.screens.machines, to: 'machines' });
  if (screen !== 'overview')
    crumbs.push({
      label: screen === 'machine' ? data.machineDetail.machine.name : ui.screens[screen],
    });
  else crumbs.push({ label: ui.screens.overview });
  const needs = data.needsYou.length;
  const problems = data.findings.filter((f) => f.severity === 'problem').length;
  const failed = data.jobs.filter((j) => j.state === 'failed').length;
  const running = data.jobs.filter((j) => j.state === 'running').length;

  return (
    <div className="c09-frame">
      <nav className="c09-rail" aria-label={ui.product}>
        <Link className="c09-rail__mark" to={href('overview')} aria-label={ui.product}>
          <span aria-hidden="true">❯</span>
        </Link>
        <ul className="c09-rail__list">
          {RAIL.map((s) => (
            <li key={s}>
              <Link
                className="c09-rail__item"
                to={href(s)}
                aria-current={s === screen ? 'page' : s === place ? 'true' : undefined}
              >
                <span className="c09-rail__glyph" aria-hidden="true">
                  {GLYPH[s]}
                </span>
                <span className="c09-rail__word">{ui.screens[s]}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="c09-rail__foot">
          <button
            type="button"
            className="c09-rail__item"
            onClick={() => setPalette(true)}
            aria-keyshortcuts=":"
          >
            <span className="c09-rail__glyph" aria-hidden="true">
              :
            </span>
            <span className="c09-rail__word">{ui.actions.open}</span>
          </button>
          <button
            type="button"
            className="c09-rail__item"
            onClick={() => setKeys(true)}
            aria-keyshortcuts="?"
          >
            <span className="c09-rail__glyph" aria-hidden="true">
              ?
            </span>
            <span className="c09-rail__word">{keysWord}</span>
          </button>
        </div>
      </nav>

      <div className="c09-col">
        <header className="c09-head">
          <button
            type="button"
            className="c09-cmdline"
            onClick={() => setPalette(true)}
            aria-keyshortcuts=":"
            aria-haspopup="dialog"
          >
            <span className="c09-prompt" aria-hidden="true">
              :
            </span>
            <span className="c09-cmdline__text">{ui.actions.open}</span>
            <span className="c09-caret" aria-hidden="true" />
            <kbd className="c09-cmdline__kbd" aria-hidden="true">
              :
            </kbd>
          </button>
          <ul className="c09-head__counts">
            <li>
              <Link className="c09-count c09-count--needs-you" to={href('overview')}>
                <span aria-hidden="true">▲</span> {needs}{' '}
                <span className="c09-count__word">{ui.sections.needsYou}</span>
              </Link>
            </li>
            <li>
              <Link className="c09-count c09-count--problem" to={href('jobs')}>
                <span aria-hidden="true">✕</span> {failed}{' '}
                <span className="c09-count__word">{ui.jobState.failed}</span>
              </Link>
            </li>
            <li className="c09-head__wide">
              <Link className="c09-count c09-count--note" to={href('jobs')}>
                <span aria-hidden="true">▶</span> {running}{' '}
                <span className="c09-count__word">{ui.jobState.running}</span>
              </Link>
            </li>
          </ul>
        </header>

        <nav className="c09-crumbs" aria-label={ui.screens[screen]}>
          <ol>
            {crumbs.map((c, i) => (
              <li key={`${c.label}-${i}`}>
                {i > 0 ? (
                  <span className="c09-crumbs__sep" aria-hidden="true">
                    ›
                  </span>
                ) : null}
                {c.to && i < crumbs.length - 1 ? (
                  <Link className="c09-link" to={href(c.to)}>
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="c09-crumbs__now">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <main id="screen" className="c09-main" tabIndex={-1}>
          <h1 className="c09-h1">
            <span className="c09-h1__glyph" aria-hidden="true">
              {GLYPH[screen]}
            </span>
            {screen === 'machine' ? (
              <>
                <span className="c09-muted">{ui.headings.machine}</span>{' '}
                {data.machineDetail.machine.name}
              </>
            ) : (
              ui.headings[screen]
            )}
          </h1>
          {body[screen]}
        </main>

        <footer className="c09-status">
          <span className="c09-status__keys">
            <button type="button" className="c09-hint" onClick={() => setPalette(true)}>
              <kbd>:</kbd> {ui.actions.open}
            </button>
            <button
              type="button"
              className="c09-hint"
              onClick={() => {
                if (!focusFilter()) setPalette(true);
              }}
            >
              <kbd>/</kbd>{' '}
              {FILTERED.includes(screen) ? ui.actions.search : ui.actions.open}
            </button>
            <button type="button" className="c09-hint" onClick={() => setKeys(true)}>
              <kbd>?</kbd> {keysWord}
            </button>
          </span>
          <span className="c09-muted c09-small">
            {ui.asOfLabel} <span className="c09-mono">{data.asOf}</span>
          </span>
        </footer>
      </div>

      <nav className="c09-bar" aria-label={ui.product}>
        <ul>
          {BAR.map((s) => (
            <li key={s}>
              <Link
                className="c09-bar__item"
                to={href(s)}
                aria-current={s === screen ? 'page' : s === place ? 'true' : undefined}
              >
                <span className="c09-bar__glyph" aria-hidden="true">
                  {GLYPH[s]}
                </span>
                <span className="c09-bar__word">{ui.screens[s]}</span>
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="c09-bar__item"
              aria-haspopup="dialog"
              aria-current={place === 'add-machine' ? 'true' : undefined}
              onClick={() => setMore(true)}
            >
              <span className="c09-bar__glyph" aria-hidden="true">
                ⋯
              </span>
              <span className="c09-bar__word">{ui.actions.seeAll}</span>
            </button>
          </li>
        </ul>
      </nav>

      <Palette
        open={palette}
        onClose={() => setPalette(false)}
        commands={commands}
        run={run}
        label={ui.actions.open}
        searchLabel={ui.actions.search}
      />

      <Sheet
        open={keys}
        onClose={() => setKeys(false)}
        label={keysWord}
        closeLabel={ui.actions.back}
      >
        <dl className="c09-keys">
          {(
            [
              [':', ui.actions.open],
              ['/', ui.actions.search],
              ['?', keysWord],
              ['j', `${ui.actions.next} ↓`],
              ['k', `${ui.actions.back} ↑`],
              ['Esc', ui.actions.clear],
              ...props.screens.map((s) => [s.key, ui.screens[s.id]] as [string, string]),
              ['m', `${ui.review.themeSwitch}: ${ui.review.dark} / ${ui.review.light}`],
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k} className="c09-keys__row">
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="c09-muted c09-small">{ui.review.keys}</p>
      </Sheet>

      <Sheet
        open={more}
        onClose={() => setMore(false)}
        label={ui.actions.seeAll}
        closeLabel={ui.actions.back}
        bottom
      >
        <ul className="c09-more">
          {(['add-machine', 'machine'] as ScreenId[]).map((s) => (
            <li key={s}>
              <Link
                className="c09-more__item"
                to={href(s)}
                onClick={() => setMore(false)}
                aria-current={s === screen ? 'page' : undefined}
              >
                <span aria-hidden="true">{GLYPH[s]}</span>
                {s === 'machine' ? data.machineDetail.machine.name : ui.screens[s]}
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="c09-more__item"
              onClick={() => {
                setMore(false);
                setPalette(true);
              }}
            >
              <span aria-hidden="true">:</span>
              {ui.actions.open}
            </button>
          </li>
          <li>
            <button
              type="button"
              className="c09-more__item"
              onClick={() => {
                setMore(false);
                setKeys(true);
              }}
            >
              <span aria-hidden="true">?</span>
              {keysWord}
            </button>
          </li>
        </ul>
      </Sheet>
    </div>
  );
}

/** A modal sheet on the native dialog: focus stays inside, Esc closes, focus returns. */
function Sheet({
  open,
  onClose,
  label,
  closeLabel,
  bottom,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  closeLabel: string;
  bottom?: boolean | undefined;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`c09-dialog${bottom ? ' c09-dialog--bottom' : ''}`}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="c09-dialog__head">
        <h2 className="c09-dialog__title">{label}</h2>
        <button type="button" className="c09-btn c09-btn--quiet" onClick={onClose}>
          {closeLabel}
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** The `:` palette: a combobox over every place, panel, machine, runner and repository. */
function Palette({
  open,
  onClose,
  commands,
  run,
  label,
  searchLabel,
}: {
  open: boolean;
  onClose: () => void;
  commands: readonly Command[];
  run: (c: Command) => void;
  label: string;
  searchLabel: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const hits = n
      ? commands.filter((c) => {
          const hay = `${c.label} ${c.hint}`.toLowerCase();
          return n.split(/\s+/).every((w) => hay.includes(w));
        })
      : commands.filter((c) => !c.id.startsWith('r-'));
    return hits.slice(0, 9);
  }, [q, commands]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setQ('');
      setActive(0);
      d.showModal();
      input.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => setActive(0), [q]);
  const pick = list[active];
  return (
    <dialog
      ref={ref}
      className="c09-dialog c09-dialog--palette"
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="c09-palette__line">
        <span className="c09-prompt" aria-hidden="true">
          :
        </span>
        <label className="kit-sr" htmlFor="c09-palette-q">
          {searchLabel}
        </label>
        <input
          ref={input}
          id="c09-palette-q"
          className="c09-palette__input"
          role="combobox"
          aria-expanded="true"
          aria-controls="c09-palette-list"
          aria-activedescendant={pick ? `c09-cmd-${pick.id}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(list.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter' && pick) {
              e.preventDefault();
              run(pick);
            }
          }}
        />
        <kbd className="c09-cmdline__kbd" aria-hidden="true">
          Esc
        </kbd>
      </div>
      <ul
        id="c09-palette-list"
        className="c09-palette__list"
        role="listbox"
        aria-label={label}
      >
        {list.length === 0 ? (
          <li className="c09-palette__empty c09-muted" role="presentation">
            ·
          </li>
        ) : (
          list.map((c, i) => (
            <li
              key={c.id}
              id={`c09-cmd-${c.id}`}
              role="option"
              aria-selected={i === active}
              className="c09-palette__opt"
              onMouseMove={() => setActive(i)}
              onClick={() => run(c)}
            >
              <span className="c09-palette__glyph" aria-hidden="true">
                {c.glyph}
              </span>
              <span className="c09-palette__label">{c.label}</span>
              <span className="c09-palette__hint">{c.hint}</span>
            </li>
          ))
        )}
      </ul>
      <span className="kit-sr" aria-live="polite">
        {list.length}
      </span>
    </dialog>
  );
}
