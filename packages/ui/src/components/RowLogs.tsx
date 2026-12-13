// LOOK297 (owner 10 Dec, D526): the log tools and the open state of the rows of a RowTimeline that open to a log. Used by
// RowTimeline only: a row with a `log` opens to its numbered lines under it, and the timeline's header gets the tools
// (a search that highlights every match and opens its rows, Enter for the next match, Timestamps, Expand all, Collapse all, Follow for a running step). The page passes the
// rows with their lines, the focus (`?step`, `?line`) and callbacks; it holds no log state of its own.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { SearchBar } from './Controls';
import { ExpandAll } from './ExpandAll';
import { CheckRow } from './Fields';
import {
  LogLines,
  groupOf,
  type JobLogFocus,
  type JobLogHit,
  type JobLogStepData,
} from './LogLines';

/** What a RowTimeline needs from the page to open rows to logs. */
export interface RowLogsConfig {
  /** The address of the rows on the page (an id prefix), usually the job's id. */
  id: string | number;
  /** The page asks for a step or a line (`?step=n` is `no: 0`, `?line=n:m` a line); a new token each time. */
  focus?: JobLogFocus | undefined;
  /** The person opened a row by hand: the page keeps it in the address. */
  onPick?: ((n: number) => void) | undefined;
  /** An open row whose lines are not here (`loaded: false`) is asked for, once. */
  onOpen?: ((n: number) => void) | undefined;
  /** A search of two characters or more starts: the page reads the rows it has not read yet. */
  onSearch?: ((unread: readonly number[]) => void) | undefined;
  loadingText?: string | undefined;
  /** `own` (the default): the tools carry a search box for these rows. `none`: the page searches elsewhere and `highlight` marks its text. */
  search?: 'own' | 'none' | undefined;
  highlight?: string | undefined;
  /** The hits of the own search when the page finds them its own way (LOOK349: a caller of the JobLog part kept this); else the lines read so far. */
  searchHits?: ((query: string) => readonly JobLogHit[]) | undefined;
}

/** The hits of a search in the lines read so far. */
export function findLogHits(steps: readonly JobLogStepData[], q: string): JobLogHit[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  const hits: JobLogHit[] = [];
  for (const s of steps)
    for (const it of s.items) {
      const all = it.type === 'line' ? [it.line] : [it.group.head, ...it.group.lines];
      for (const l of all)
        if (l.text.toLowerCase().includes(needle)) hits.push({ step: s.n, no: l.no });
    }
  return hits;
}

export interface RowLogs {
  /** The tools for the header of the timeline; null when no row has a log. */
  tools: ReactNode;
  /** LOOK309: Expand all / Collapse all of the steps, apart from the tools: the timeline puts them in the ruler row. */
  fold: ReactNode;
  isOpen: (n: number) => boolean;
  flip: (n: number) => void;
  /** The lines of an open row, drawn under it. */
  body: (n: number) => ReactNode;
}

export function useRowLogs(
  steps: readonly JobLogStepData[],
  cfg: RowLogsConfig | undefined,
): RowLogs {
  const id = cfg?.id ?? 0;
  const {
    focus,
    onPick,
    onOpen,
    onSearch,
    loadingText = 'Loading the lines of this step.',
    search = 'own',
    highlight = '',
    searchHits,
  } = cfg ?? {};
  const failed = steps.find((s) => s.kind === 'failed');
  const running = steps.find((s) => s.kind === 'running');
  const [open, setOpen] = useState<ReadonlySet<number>>(
    () => new Set([failed?.n ?? running?.n].filter((n): n is number => n !== undefined)),
  );
  const [groups, setGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [stamps, setStamps] = useState(false);
  const [follow, setFollow] = useState(true);
  const [own, setOwn] = useState('');
  const [cur, setCur] = useState(0);
  // An address that names a step or a line (`?step=`, `?line=`) wins over the failed step's own first error.
  const explicit = useRef(focus !== undefined);
  const [scroll, setScroll] = useState<JobLogFocus | undefined>(
    focus === undefined && failed?.errorNo !== undefined
      ? { step: failed.n, no: failed.errorNo, token: 0 }
      : undefined,
  );
  const hits = useMemo(
    () =>
      search === 'none'
        ? []
        : searchHits
          ? [...searchHits(own)]
          : findLogHits(steps, own),
    [own, steps, search, searchHits],
  );
  const seen = useRef<number | undefined>(failed?.n);
  const asked = useRef<Set<number>>(new Set());
  const lastLine: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  // The rows the person opened by hand stay open when the page picks another row.
  const manual = useRef<Set<number>>(new Set());

  const reveal = (step: number, no: number, token: number) => {
    if (no === 0) {
      setOpen(new Set([...manual.current, step]));
      setScroll({ step, no, token });
      return;
    }
    const s = steps.find((x) => x.n === step);
    const g = s ? groupOf(s, no) : undefined;
    setOpen((o) => new Set(o).add(step));
    if (g) setGroups((o) => new Set(o).add(`${step}:${g.id}`));
    setScroll({ step, no, token });
  };

  useEffect(() => {
    if (!onOpen) return;
    for (const s of steps) {
      if (s.loaded === false && open.has(s.n) && !asked.current.has(s.n)) {
        asked.current.add(s.n);
        onOpen(s.n);
      }
    }
  }, [steps, open, onOpen]);

  useEffect(() => {
    if (failed && !explicit.current && seen.current !== failed.n) {
      seen.current = failed.n;
      if (failed.errorNo !== undefined) reveal(failed.n, failed.errorNo, Date.now());
    }
  }, [failed?.n]);

  useEffect(() => {
    if (!explicit.current && failed?.errorNo !== undefined)
      reveal(failed.n, failed.errorNo, Date.now());
  }, [failed?.errorNo]);

  // The line of an address is in a group that exists only once its step is read: open it again then.
  const focusLines = focus ? (steps.find((x) => x.n === focus.step)?.lineCount ?? 0) : 0;
  useEffect(() => {
    if (focus) reveal(focus.step, focus.no, focus.token);
  }, [focus?.token, focus?.no ? focusLines : 0]);

  // A new search reads what is not read, opens every row and group that holds a match and goes to the first one.
  useEffect(() => {
    setCur(0);
    if (search === 'own' && own.trim().length >= 2) {
      const unread = steps.filter((s) => s.loaded === false).map((s) => s.n);
      if (unread.length > 0) onSearch?.(unread);
    }
    if (!hits.length) return;
    setOpen((o) => {
      const n = new Set(o);
      hits.forEach((h) => n.add(h.step));
      return n;
    });
    setGroups((o) => {
      const n = new Set(o);
      hits.forEach((h) => {
        const s = steps.find((x) => x.n === h.step);
        const g = s ? groupOf(s, h.no) : undefined;
        if (g) n.add(`${h.step}:${g.id}`);
      });
      return n;
    });
    const h = hits[0];
    if (h) setScroll({ step: h.step, no: h.no, token: Date.now() });
  }, [own, hits.length]);

  // The target may be read after the address opens: go again once its step has its lines.
  const target = scroll ? steps.find((x) => x.n === scroll.step) : undefined;
  const targetLines = target?.lineCount ?? 0;
  useEffect(() => {
    if (!scroll) return;
    const el = document.getElementById(
      scroll.no === 0
        ? `jl-step-${id}-${scroll.step}`
        : `jl-${id}-${scroll.step}-${scroll.no}`,
    );
    el?.scrollIntoView?.({ block: scroll.no === 0 ? 'start' : 'center' });
  }, [scroll, id, targetLines]);

  // Follow: the page scrolls to the last line of the running step while lines arrive; a scroll up switches it off.
  const runningLines = running?.lineCount ?? 0;
  const followNow = follow && running !== undefined && open.has(running.n);
  useEffect(() => {
    if (followNow) lastLine.current?.scrollIntoView?.({ block: 'end' });
  }, [followNow, runningLines]);
  useEffect(() => {
    if (!followNow) return;
    let y = 0;
    const up = () => setFollow(false);
    const wheel = (e: WheelEvent) => {
      if (e.deltaY < 0) up();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === 'Home') up();
    };
    const start = (e: TouchEvent) => {
      y = e.touches[0]?.clientY ?? 0;
    };
    const move = (e: TouchEvent) => {
      if ((e.touches[0]?.clientY ?? 0) > y + 8) up();
    };
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('keydown', key);
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    return () => {
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', move);
    };
  }, [followNow]);

  const go = (d: number) => {
    if (!hits.length) return;
    const i = (cur + d + hits.length) % hits.length;
    setCur(i);
    const h = hits[i];
    if (h) reveal(h.step, h.no, Date.now());
  };
  const flip = (n: number) => {
    if (open.has(n)) manual.current.delete(n);
    else {
      manual.current.add(n);
      onPick?.(n);
    }
    setOpen((o) => {
      const x = new Set(o);
      if (x.has(n)) x.delete(n);
      else x.add(n);
      return x;
    });
  };
  const flipGroup = (key: string) =>
    setGroups((o) => {
      const x = new Set(o);
      if (x.has(key)) x.delete(key);
      else x.add(key);
      return x;
    });
  const foldable = steps.filter((s) => s.lineCount > 0 || s.loaded === false);
  const groupKeys = foldable.flatMap((s) =>
    s.items.flatMap((it) => (it.type === 'group' ? [`${s.n}:${it.group.id}`] : [])),
  );
  const allOpen =
    foldable.every((s) => open.has(s.n)) && groupKeys.every((k) => groups.has(k));
  const allClosed = open.size === 0 && groups.size === 0;
  const currentHit = hits[cur];

  const fold: ReactNode =
    steps.length > 0 && foldable.length ? (
      <ExpandAll
        what="steps and groups"
        allOpen={allOpen}
        allClosed={allClosed}
        onExpand={() => {
          setOpen(new Set(foldable.map((s) => s.n)));
          setGroups(new Set(groupKeys));
        }}
        onCollapse={() => {
          setOpen(new Set());
          setGroups(new Set());
        }}
      />
    ) : null;

  const tools: ReactNode =
    steps.length === 0 ? null : (
      <div className="ds-job-log__tools">
        {search === 'own' ? (
          <SearchBar
            value={own}
            onChange={setOwn}
            onEnter={() => go(1)}
            label="Search logs"
            placeholder="Search this job's logs"
          />
        ) : null}
        {search === 'own' && own.trim().length >= 2 ? (
          <span className="ds-job-log__count" role="status">
            {hits.length ? `${cur + 1} of ${hits.length}` : 'no match'}
          </span>
        ) : null}
        <CheckRow label="Timestamps" checked={stamps} onChange={setStamps} />
        {running ? (
          <CheckRow label="Follow" checked={follow} onChange={setFollow} />
        ) : null}
      </div>
    );

  return {
    tools,
    fold,
    isOpen: (n) => open.has(n),
    flip,
    body: (n) => {
      const st = steps.find((x) => x.n === n);
      if (!st || !open.has(n) || !(st.lineCount > 0 || st.loaded === false)) return null;
      return (
        <LogLines
          jobId={id}
          step={st}
          groups={groups}
          onGroup={flipGroup}
          stamps={stamps}
          query={search === 'none' ? highlight : own}
          current={currentHit?.step === n ? currentHit.no : undefined}
          endRef={st.kind === 'running' ? lastLine : undefined}
          loadingText={loadingText}
        />
      );
    },
  };
}
