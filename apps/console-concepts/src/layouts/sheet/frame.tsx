// The frame of the Sheet layout: header, area menu, sub-page tabs, the bar (address box, content, command line), the
// ruler, and the status line. Every word comes from `nav`, `ui` and `data`.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { letter } from './grid.tsx';

export interface BarInfo {
  addr: string;
  text: string;
  go: string | null;
  cli: string | null;
  edit: boolean;
  count: string | null;
}

export const EMPTY_BAR: BarInfo = {
  addr: '',
  text: '',
  go: null,
  cli: null,
  edit: false,
  count: null,
};

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Read what the bar shows for a cell. */
export function readCell(el: HTMLElement): BarInfo {
  const input = el.querySelector<HTMLInputElement>(
    'input:not([type=radio]):not([type=checkbox])',
  );
  const text = el.dataset.text ?? (input ? input.value : squash(el.textContent ?? ''));
  let count: string | null = null;
  let row: Element | null = el.closest('.sh-row');
  while (row) {
    const c = (row as HTMLElement).dataset.count;
    if (c) {
      count = c;
      break;
    }
    row = row.previousElementSibling;
  }
  return {
    addr: `${letter(Number(el.dataset.c ?? 0))}${el.dataset.r ?? ''}`,
    text,
    go: el.dataset.go ?? null,
    cli: el.dataset.cli ?? null,
    edit: el.dataset.edit === 'true',
    count,
  };
}

// ---------------------------------------------------------------------------------------------- header and menus

function Inert({
  item,
  className,
}: {
  item: NavAreaItem | NavSubItem;
  className?: string;
}) {
  return (
    <span className={className} aria-disabled="true">
      {item.label}
    </span>
  );
}

/** `4 of 5` out of `4 of 5 machines online`. */
const shortStatus = (s: string) => /\d+\D+\d+/.exec(s)?.[0] ?? s;

export function Header({
  p,
  n,
  openCommands,
}: {
  p: LayoutProps;
  n: number;
  openCommands: () => void;
}) {
  const h = p.nav.header;
  const sh = p.ui.shell;
  const needs = p.data.needsYou.length;
  const needsLink =
    needs > 0 ? (
      <Link className="sh-hlink" to={p.href('overview')} tabIndex={0}>
        ◷ {sh.needsYou} {needs}
      </Link>
    ) : null;
  if (n === 2)
    return (
      <header className="sh-header" data-phone="true">
        <div className="sh-header__row">
          <span className="sh-header__product">{h.product}</span>
        </div>
        <div className="sh-header__row">
          <span>✓ {shortStatus(h.status)}</span>
          <span aria-label={h.live}>
            <span aria-hidden="true">●</span>
          </span>
          {needsLink}
          <button
            type="button"
            className="sh-hbtn"
            aria-label={sh.commandsTitle}
            onClick={openCommands}
          >
            /
          </button>
        </div>
      </header>
    );
  return (
    <header className="sh-header">
      <span className="sh-header__product">{n === 6 ? p.ui.product : h.product}</span>
      <span>✓ {h.status}</span>
      <span>
        <span aria-hidden="true">●</span> {h.live}
      </span>
      {needsLink}
      <span className="sh-header__right">
        <button type="button" className="sh-hbtn" onClick={openCommands}>
          {sh.commands} <kbd>{sh.paletteHint}</kbd>
        </button>
        <span>
          {h.login} <span className="sh-muted">{h.role}</span>
        </span>
      </span>
    </header>
  );
}

function NavItem({ item }: { item: NavAreaItem | NavSubItem }) {
  if (item.href === null) return <Inert item={item} className="sh-nav__item" />;
  return (
    <Link
      className="sh-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}

export function Menu({ p, n }: { p: LayoutProps; n: number }) {
  const { nav, ui } = p;
  const sh = ui.shell;
  const [open, setOpen] = useState(false);
  if (n === 2)
    return (
      <>
        <div className="sh-menu" data-phone="true">
          <button
            type="button"
            className="sh-menu__btn"
            aria-expanded={open}
            aria-controls="sh-menu-list"
            onClick={() => setOpen(true)}
          >
            {sh.menuHere}: {nav.area.label} ▾
          </button>
        </div>
        {open ? (
          <nav id="sh-menu-list" className="sh-menu__full" aria-label={sh.areas}>
            <div className="sh-menu__top">
              <button type="button" className="sh-hbtn" onClick={() => setOpen(false)}>
                {sh.menuClose}
              </button>
            </div>
            <ul>
              {nav.areas.map((a) => (
                <li key={a.id}>
                  {a.href === null ? (
                    <span className="sh-menu__item" aria-disabled="true">
                      {a.label} <span className="sh-muted">{sh.notBuilt}</span>
                    </span>
                  ) : (
                    <Link
                      className="sh-menu__item"
                      to={a.href}
                      aria-current={a.current ? 'page' : undefined}
                      onClick={() => setOpen(false)}
                    >
                      {a.label}
                    </Link>
                  )}
                  {a.current && a.sub.length > 0 ? (
                    <ul className="sh-menu__sub" aria-label={nav.subLabel}>
                      {a.sub.map((x) => (
                        <li key={x.id}>
                          {x.href === null ? (
                            <span className="sh-menu__item" aria-disabled="true">
                              {x.label} <span className="sh-muted">{sh.notBuilt}</span>
                            </span>
                          ) : (
                            <Link
                              className="sh-menu__item"
                              to={x.href}
                              aria-current={x.current ? 'page' : undefined}
                              onClick={() => setOpen(false)}
                            >
                              {x.label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </>
    );
  return (
    <>
      <nav className="sh-menu" aria-label={sh.areas}>
        <ul>
          {nav.areas.map((a, i) => (
            <li key={a.id}>
              <span className="sh-menu__num" aria-hidden="true">
                {i + 1}
              </span>
              <NavItem item={a} />
            </li>
          ))}
        </ul>
      </nav>
      {nav.sub.length > 0 ? (
        <nav className="sh-tabs" aria-label={nav.subLabel}>
          <ul>
            {nav.sub.map((x) => (
              <li key={x.id}>
                <NavItem item={x} />
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- the bar

export function Bar({
  p,
  info,
  cmd,
  setCmd,
  rangesOf,
  jump,
  restore,
}: {
  p: LayoutProps;
  info: BarInfo;
  cmd: boolean;
  setCmd: (on: boolean) => void;
  rangesOf: () => { label: string; r: number; c: number }[];
  jump: (r: number, c: number) => void;
  restore: () => void;
}) {
  const sh = p.ui.shell;
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [pick, setPick] = useState(0);
  const [list, setList] = useState(false);
  const [ranges, setRanges] = useState<{ label: string; r: number; c: number }[]>([]);
  const [long, setLong] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (cmd) {
      setQuery('');
      setPick(0);
      input.current?.focus();
    }
  }, [cmd]);
  const q = query.trim().toLowerCase();
  const found = p.nav.commands.filter(
    (c) => q === '' || c.label.toLowerCase().includes(q) || c.realPath.includes(q),
  );
  const addr = /^([A-Za-z])(\d+)$/.exec(query.trim());
  const open = (i: number) => {
    const c = found[i];
    if (addr) {
      jump(Number(addr[2]), addr[1]!.toUpperCase().charCodeAt(0) - 65);
      setCmd(false);
      return;
    }
    if (c?.href) {
      navigate(c.href);
      setCmd(false);
    }
  };
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setCmd(false);
      restore();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPick((x) => Math.min(found.length - 1, x + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPick((x) => Math.max(0, x - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(pick);
    }
  };
  const groups = [...new Set(found.map((c) => c.hint))];
  const copy = () => {
    try {
      void navigator.clipboard?.writeText(info.cli ?? '');
    } catch {
      /* the command stays on screen */
    }
  };
  const cli = info.cli;
  return (
    <div className="sh-bar" data-cmd={cmd ? 'true' : undefined}>
      <div className="sh-bar__addrwrap">
        <button
          type="button"
          className="sh-bar__addr"
          aria-expanded={list}
          aria-haspopup="listbox"
          onClick={() => {
            if (cmd) return;
            setRanges(rangesOf());
            setList((o) => !o);
          }}
        >
          {cmd ? '/' : info.addr}
        </button>
        {list && !cmd ? (
          <ul className="sh-pop" role="listbox" aria-label={p.ui.sections.pool}>
            {ranges.map((r) => (
              <li key={`${r.r}-${r.label}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => {
                    setList(false);
                    jump(r.r, r.c);
                  }}
                >
                  <span className="sh-muted">
                    {letter(r.c)}
                    {r.r}
                  </span>{' '}
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <span className="sh-bar__eq" aria-hidden="true">
        =
      </span>
      {cmd ? (
        <div className="sh-bar__cmd">
          <input
            ref={input}
            type="text"
            value={query}
            placeholder={sh.commandsSearch}
            aria-label={sh.commandsTitle}
            onChange={(e) => {
              setQuery(e.target.value);
              setPick(0);
            }}
            onKeyDown={onKey}
          />
          <ul className="sh-pop sh-pop--cmd" role="listbox" aria-label={sh.commandsTitle}>
            {found.length === 0 && !addr ? (
              <li className="sh-pop__empty">{sh.commandsEmpty}</li>
            ) : null}
            {groups.map((g) => (
              <li key={g}>
                <span className="sh-pop__group">{g}</span>
                <ul>
                  {found
                    .map((c, i) => ({ c, i }))
                    .filter((x) => x.c.hint === g)
                    .map(({ c, i }) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={i === pick}
                          aria-disabled={c.href === null ? 'true' : undefined}
                          data-on={i === pick ? 'true' : undefined}
                          onClick={() => open(i)}
                        >
                          {c.label} <span className="sh-muted">{c.realPath}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="sh-bar__content" aria-live="polite">
          <span className={long ? 'sh-bar__text' : 'sh-bar__text sh-clamp'}>
            {cli ?? info.text}
            {info.go && !cli ? ` → ${info.go}` : ''}
          </span>
          {cli ? (
            <button type="button" className="sh-btn sh-btn--sm" onClick={copy}>
              {p.ui.actions.copy}
            </button>
          ) : null}
          {info.edit ? (
            <span className="sh-bar__edit" aria-hidden="true">
              ✎
            </span>
          ) : null}
          <button
            type="button"
            className="sh-bar__more"
            aria-pressed={long}
            aria-label={p.ui.actions.seeAll}
            onClick={() => setLong((o) => !o)}
          >
            {long ? '▴' : '▾'}
          </button>
        </div>
      )}
    </div>
  );
}

export function Ruler({ n, lit }: { n: number; lit: number }) {
  return (
    <div className="sh-ruler" aria-hidden="true">
      <div className="sh-gut sh-gut--corner" />
      <div className="sh-cells">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="sh-ruler__l" data-lit={i === lit ? 'true' : undefined}>
            {letter(i)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Status({
  p,
  n,
  info,
  heldWords,
}: {
  p: LayoutProps;
  n: number;
  info: BarInfo;
  heldWords: ReactNode;
}) {
  const sh = p.ui.shell;
  return (
    <footer className="sh-status">
      <span className="sh-status__c">
        {heldWords ?? (
          <>
            <span aria-hidden="true">●</span> {sh.live}
          </>
        )}
      </span>
      <span className="sh-status__c">{p.nav.place.words}</span>
      {n >= 6 && info.count ? <span className="sh-status__c">{info.count}</span> : null}
      {n >= 8 ? (
        <ul className="sh-status__c sh-status__keys" aria-label={sh.keys}>
          {p.nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> <span className="sh-muted">{k.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {n >= 6 ? (
        <span className="sh-status__c sh-status__asof">
          {p.ui.asOfLabel} {p.data.asOf}
        </span>
      ) : null}
    </footer>
  );
}

/** Keep the height of the sticky top block in a variable so a head band can stick right under it. */
export function useTopHeight(
  ref: RefObject<HTMLElement | null>,
  root: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    const el = ref.current;
    const host = root.current;
    if (!el || !host || typeof ResizeObserver === 'undefined') return;
    const set = () => host.style.setProperty('--sh-top', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, root]);
}
