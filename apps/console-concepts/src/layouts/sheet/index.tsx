// Sheet: the whole console is one worksheet. Every value sits in a cell with an address, the bar above the grid shows
// the full content of the cell under the cursor and is also the command line. Built from design/sheet.md.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import './sheet.css';
import type { AppScreenId, LayoutProps } from '../../screens.ts';
import { PartsLive } from '../../parts/index.ts';
import {
  Bar,
  EMPTY_BAR,
  Header,
  Menu,
  Ruler,
  Status,
  readCell,
  useTopHeight,
  type BarInfo,
} from './frame.tsx';
import { GridContext, letter, useTracks, type Cursor } from './grid.tsx';
import type { Out, SP } from './kit.tsx';
import {
  OverviewScreen,
  MachinesScreen,
  MachineScreen,
  PoolScreen,
} from './screensA.tsx';
import {
  JobsScreen,
  RepositoriesScreen,
  SuggestionsScreen,
  AddMachineScreen,
  RunScreen,
  RunnerScreen,
  UxScreen,
} from './screensB.tsx';

const BODIES: Record<AppScreenId, ComponentType<{ p: SP; host: Host }>> = {
  overview: OverviewScreen,
  machines: MachinesScreen,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachineScreen,
  run: RunScreen,
  runner: RunnerScreen,
  ux: UxScreen,
};

/** What the frame offers a screen. */
export interface Host {
  /** Move the cursor to a cell. */
  jump: (r: number, c: number) => void;
}

const covers = (e: HTMLElement, c: number): boolean => {
  const from = Number(e.dataset.c);
  return c - from >= 0 && from + Number(e.dataset.s) - c > 0;
};

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  !!t.closest('input, textarea, select, [contenteditable=true]');

export default function Layout(props: LayoutProps) {
  const n = useTracks();
  const [cur, setCur] = useState<Cursor>({ r: 1, c: 0 });
  const [bar, setBar] = useState<BarInfo>(EMPTY_BAR);
  const [cmd, setCmd] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const back = useRef<HTMLElement | null>(null);
  useTopHeight(top, root);

  const sp: SP = useMemo(() => ({ ...props, n }), [props, n]);
  const pageKey = `${props.screen}:${props.wizardState}:${n}`;

  const cells = useCallback((): HTMLElement[] => {
    const m = main.current;
    return m ? Array.from(m.querySelectorAll<HTMLElement>('[data-cell]')) : [];
  }, []);

  const find = useCallback(
    (r: number, c: number): HTMLElement | undefined =>
      cells().find((e) => e.dataset.r === String(r) && e.dataset.c === String(c)),
    [cells],
  );

  const pick = useCallback((r: number, c: number) => setCur({ r, c }), []);

  // The bar follows the cursor, and re-reads the cell when the page changes under it (a live value, an edit).
  useLayoutEffect(() => {
    const read = () => {
      const el = find(cur.r, cur.c);
      setBar((old) => {
        const next = el ? readCell(el) : EMPTY_BAR;
        return JSON.stringify(old) === JSON.stringify(next) ? old : next;
      });
    };
    read();
    const m = main.current;
    if (!m || typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(read);
    mo.observe(m, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-text', 'data-changed'],
    });
    m.addEventListener('input', read);
    return () => {
      mo.disconnect();
      m.removeEventListener('input', read);
    };
  }, [cur, find, pageKey]);

  useEffect(() => {
    setCur({ r: 1, c: 0 });
  }, [pageKey]);

  const focusCell = useCallback(
    (r: number, c: number) => {
      requestAnimationFrame(() => {
        const el = find(r, c);
        if (el) el.focus({ preventScroll: false });
      });
    },
    [find],
  );

  const jump = useCallback(
    (r: number, c: number) => {
      const all = cells();
      const inRow = all.filter((e) => e.dataset.r === String(r));
      const hit =
        inRow.find((e) => covers(e, c)) ??
        inRow[0] ??
        all.find((e) => Number(e.dataset.r) >= r) ??
        all[all.length - 1];
      if (!hit) return;
      const next = { r: Number(hit.dataset.r), c: Number(hit.dataset.c) };
      setCur(next);
      focusCell(next.r, next.c);
    },
    [cells, focusCell],
  );

  const rangesOf = useCallback(() => {
    const m = main.current;
    if (!m) return [];
    return Array.from(m.querySelectorAll<HTMLElement>('.sh-row[data-band="true"]')).map(
      (row) => ({
        label: (row.querySelector('.sh-band__t')?.textContent ?? '').trim(),
        r: Number(row.dataset.r),
        c: 0,
      }),
    );
  }, []);

  const openCommands = useCallback(() => {
    back.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCmd(true);
  }, []);

  const restore = useCallback(() => {
    const el = find(cur.r, cur.c);
    (el ?? back.current)?.focus();
  }, [cur, find]);

  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const isK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      if (isK || (e.key === '/' && !typing(e.target))) {
        e.preventDefault();
        openCommands();
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [openCommands]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    if (typing(t)) return;
    const cell = t.closest<HTMLElement>('[data-cell]');
    if (!cell || t.closest('.sb, .pt')) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const all = cells().map((el) => ({
      el,
      r: Number(el.dataset.r),
      c: Number(el.dataset.c),
      s: Number(el.dataset.s),
    }));
    let dest: { r: number; c: number } | undefined;
    const key = e.key;
    if (key === 'ArrowRight' || key === 'l') {
      dest = all.filter((x) => x.r === r && x.c > c).sort((a, b) => a.c - b.c)[0];
    } else if (key === 'ArrowLeft' || key === 'h') {
      dest = all.filter((x) => x.r === r && x.c < c).sort((a, b) => b.c - a.c)[0];
    } else if (key === 'ArrowDown' || key === 'j' || key === 'ArrowUp' || key === 'k') {
      const down = key === 'ArrowDown' || key === 'j';
      const rows = [...new Set(all.map((x) => x.r))].sort((a, b) => a - b);
      const nextRow = down
        ? rows.find((x) => x > r)
        : [...rows].reverse().find((x) => x < r);
      if (nextRow !== undefined) {
        const inRow = all.filter((x) => x.r === nextRow);
        dest =
          inRow.find((x) => x.c <= c && c < x.c + x.s) ??
          [...inRow].sort((a, b) => Math.abs(a.c - c) - Math.abs(b.c - c))[0];
      }
    } else if (key === 'Enter' || key === ' ') {
      const inner = cell.querySelector<HTMLElement>(
        'a, button:not(:disabled), input[type=checkbox], input[type=radio]',
      );
      const field = cell.querySelector<HTMLInputElement>(
        'input[type=text], input[type=number]',
      );
      if (field) {
        e.preventDefault();
        field.focus();
        field.select();
      } else if (
        inner &&
        (key === 'Enter' ||
          inner.hasAttribute('aria-pressed') ||
          inner.getAttribute('role') === 'radio' ||
          inner.getAttribute('role') === 'checkbox')
      ) {
        e.preventDefault();
        inner.click();
      }
      return;
    } else if (key === 'Home') {
      dest = all.filter((x) => x.r === r).sort((a, b) => a.c - b.c)[0];
    } else if (key === 'End') {
      dest = all.filter((x) => x.r === r).sort((a, b) => b.c - a.c)[0];
    } else return;
    e.preventDefault();
    if (dest) {
      setCur({ r: dest.r, c: dest.c });
      focusCell(dest.r, dest.c);
    }
  };

  const Body = BODIES[props.screen];
  const host: Host = useMemo(() => ({ jump }), [jump]);
  const sh = props.ui.shell;
  return (
    <div
      className="sheet"
      ref={root}
      data-n={n}
      data-phone={n === 2 ? 'true' : undefined}
      style={{ ['--n' as string]: n }}
    >
      <GridContext.Provider value={{ n, cur, pick }}>
        <Header p={props} n={n} openCommands={openCommands} />
        <Menu p={props} n={n} />
        <div className="sh-top" ref={top}>
          <Bar
            p={props}
            info={bar}
            cmd={cmd}
            setCmd={setCmd}
            rangesOf={rangesOf}
            jump={jump}
            restore={restore}
          />
          <Ruler n={n} lit={cur.c} />
        </div>
        <main
          id="screen"
          ref={main}
          className="sh-main"
          tabIndex={-1}
          role="grid"
          aria-label={props.ui.screens[props.screen]}
          aria-colcount={n}
          data-letters={letter(n - 1)}
          onKeyDown={onKeyDown}
        >
          <PartsLive env={props}>
            <Body key={pageKey} p={sp} host={host} />
          </PartsLive>
        </main>
        <Status p={props} n={n} info={bar} heldWords={null} />
        <span className="sh-sr" aria-live="polite">
          {cmd ? sh.commandsTitle : ''}
        </span>
      </GridContext.Provider>
    </div>
  );
}
