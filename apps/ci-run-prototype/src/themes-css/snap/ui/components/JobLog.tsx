// LOOK201 (moved into the shared UI by LOOK211, `ds-job-log`): the job log as GitHub shows it, shared by the Run page, the
// Job page and the runner's Now. A header (job, result, duration), then one row per step (icon, name, time, chevron). A step
// opens to its lines with numbers that are anchor links, `##[group]` sections you can open, [command] lines marked, errors
// red, warnings amber, a timestamps switch. A failed step opens at its error line; a running step tails live. The lines
// flow with the page (no inner scrollbar, long lines wrap); Follow scrolls the page to the last line until you scroll up.
// Data in, words in: the part knows no job model. The app builds `JobLogStepData[]` from its own job (`joblog12.tsx`).
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { SearchBar } from './Controls';
import { ExpandAll } from './ExpandAll';
import { CheckRow } from './Fields';
import { Status, type StatusKind } from './Status';

export type JobLogKind = 'plain' | 'command' | 'group' | 'error' | 'warning' | 'notice';
export interface JobLogLine {
  /** Number inside its step, the one an anchor link uses. */
  no: number;
  ts: string;
  kind: JobLogKind;
  text: string;
}
export interface JobLogGroup {
  id: number;
  head: JobLogLine;
  lines: readonly JobLogLine[];
}
export type JobLogItem =
  { type: 'line'; line: JobLogLine } | { type: 'group'; group: JobLogGroup };
export interface JobLogStepData {
  n: number;
  name: string;
  /** The state as a glyph kind; `running` tails live, `failed` opens at its error line. */
  kind: StatusKind;
  /** The state in words, for screen readers ("passed", "not started"). */
  stateWord: string;
  /** The short time or state at the right: "12 s", "not started". */
  time: string;
  items: readonly JobLogItem[];
  lineCount: number;
  /** The first error line, where a failed step opens. */
  errorNo?: number | undefined;
  /**
   * CRSP724: the lines of this step are fetched when it opens (the controller serves one step's lines per call).
   * `false` means "not fetched yet": the step can open although `lineCount` is 0, and `onOpenStep` asks the page for
   * them. Left out, the lines are all here.
   */
  loaded?: boolean | undefined;
  /** The page is fetching the lines of this step now. */
  loading?: boolean | undefined;
}
export interface JobLogHit {
  step: number;
  no: number;
}
export interface JobLogFocus {
  step: number;
  no: number;
  /** A new number each time, so the same line can be asked for twice. */
  token: number;
}

export interface JobLogProps {
  jobId: number;
  name: string;
  kind: StatusKind;
  stateWord: string;
  /** The result in words next to the name: "failed in 2 min 13 s". */
  sub: string;
  steps: readonly JobLogStepData[];
  /** Shown instead of the steps when no step has a line yet. */
  emptyText: string;
  /** `own`: a search box for this job's log (needs `searchHits`). `none`: the page searches, `highlight` marks its text. */
  search?: 'own' | 'none' | undefined;
  searchHits?: ((query: string) => readonly JobLogHit[]) | undefined;
  highlight?: string | undefined;
  focus?: JobLogFocus | undefined;
  /** The job's own page, linked once in the header (the run page shows one job's log at a time). */
  pageLink?: string | undefined;
  /** LOOK292: the heading reads "<heading> \u00b7 <name>"; with `pageLink` the name is the link. */
  heading?: string | undefined;
  /** LOOK294: the person opened a step in the log: the page selects its row in the timeline. */
  onPickStep?: ((n: number) => void) | undefined;
  /** CRSP724: a step with `loaded: false` was opened (by the person, by a failed or running step, or by a search hit): fetch its lines. */
  onOpenStep?: ((n: number) => void) | undefined;
  /** The words of a step that is fetching its lines ("Loading the lines of this step"). Needed with `loaded: false` steps. */
  loadingText?: string | undefined;
}

/** The state as a glyph with its word for screen readers (colour never stands alone). */
export function JobLogIcon({ kind, word }: { kind: StatusKind; word: string }) {
  return <Status kind={kind} word={word} iconOnly />;
}

export function JobLog({
  jobId,
  name,
  kind,
  stateWord,
  sub,
  steps,
  emptyText,
  search = 'own',
  searchHits,
  highlight = '',
  focus,
  pageLink,
  heading,
  onPickStep,
  onOpenStep,
  loadingText = 'Loading the lines of this step.',
}: JobLogProps) {
  const failed = steps.find((s) => s.kind === 'failed');
  const running = steps.find((s) => s.kind === 'running');
  const [open, setOpen] = useState<ReadonlySet<number>>(
    () => new Set([failed?.n ?? running?.n].filter((n): n is number => n !== undefined)),
  );
  const [groups, setGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [stamps, setStamps] = useState(false);
  const [follow, setFollow] = useState(true);
  const [own, setOwn] = useState('');
  const [copied, setCopied] = useState('');
  const [cur, setCur] = useState(0);
  const [scroll, setScroll] = useState<JobLogFocus | undefined>(
    failed?.errorNo !== undefined
      ? { step: failed.n, no: failed.errorNo, token: 0 }
      : undefined,
  );
  const query = search === 'own' ? own : highlight;
  const hits = useMemo(
    () => (search === 'own' && searchHits ? searchHits(own) : []),
    [own, search, searchHits],
  );
  const seen = useRef<number | undefined>(failed?.n);
  const asked = useRef<Set<number>>(new Set());
  const lastLine = useRef<HTMLDivElement>(null);

  // LOOK294: the steps the person opened by hand stay open when a timeline row picks another step.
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

  // CRSP724: an open step whose lines are not here yet is asked for once.
  useEffect(() => {
    if (!onOpenStep) return;
    for (const s of steps) {
      if (s.loaded === false && open.has(s.n) && !asked.current.has(s.n)) {
        asked.current.add(s.n);
        onOpenStep(s.n);
      }
    }
  }, [steps, open, onOpenStep]);

  // A step that fails while you watch opens at its error line.
  useEffect(() => {
    if (failed && seen.current !== failed.n) {
      seen.current = failed.n;
      if (failed.errorNo !== undefined) reveal(failed.n, failed.errorNo, Date.now());
    }
  }, [failed?.n]);

  // CRSP724: the lines of a failed step arrive after the step opened (they are read when it opens): go to its error line then.
  useEffect(() => {
    if (failed?.errorNo !== undefined) reveal(failed.n, failed.errorNo, Date.now());
  }, [failed?.errorNo]);

  // The page asked for a line (a result of the run search).
  useEffect(() => {
    if (focus) reveal(focus.step, focus.no, focus.token);
  }, [focus?.token]);

  // A new search opens every step and group that holds a match and goes to the first one.
  useEffect(() => {
    if (search !== 'own') return;
    setCur(0);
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
  }, [own]);

  useEffect(() => {
    if (!scroll) return;
    const el = document.getElementById(
      scroll.no === 0
        ? `jl-step-${jobId}-${scroll.step}`
        : `jl-${jobId}-${scroll.step}-${scroll.no}`,
    );
    el?.scrollIntoView?.({ block: scroll.no === 0 ? 'start' : 'center' });
  }, [scroll, jobId]);

  // Follow: the page, not a box inside it, scrolls to the last line of the running step while new lines arrive. Any
  // scroll up by the person (wheel, keys, touch drag) switches it off.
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
      onPickStep?.(n);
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
  const expandAll = () => {
    setOpen(new Set(foldable.map((s) => s.n)));
    setGroups(new Set(groupKeys));
  };
  const collapseAll = () => {
    setOpen(new Set());
    setGroups(new Set());
  };
  const currentHit = hits[cur];
  // A job with no line yet (upcoming, waiting, skipped) shows the empty state, not a list of empty steps.
  const hasLines = steps.some((s) => s.lineCount > 0 || s.loaded === false);

  return (
    <section className="ds-job-log" aria-label={`Log of ${name}`}>
      <header className="ds-job-log__head">
        <JobLogIcon kind={kind} word={stateWord} />
        <h3 className="ds-job-log__title">
          {heading ? `${heading} \u00b7 ` : ''}
          {pageLink ? (
            <Link className="ds-link" to={pageLink}>
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        <span className="ds-job-log__sub">{sub}</span>
        <div className="ds-job-log__tools">
          {search === 'own' ? (
            <>
              <SearchBar
                value={own}
                onChange={setOwn}
                label="Search logs"
                placeholder="Search this job's logs"
              />
              {own.trim().length >= 2 ? (
                <span className="ds-job-log__count" role="status">
                  {hits.length ? `${cur + 1} of ${hits.length}` : 'no match'}
                </span>
              ) : null}
              <Button
                onPress={() => go(-1)}
                disabled={!hits.length}
                title="Previous match"
              >
                Prev
              </Button>
              <Button onPress={() => go(1)} disabled={!hits.length} title="Next match">
                Next
              </Button>
            </>
          ) : null}
          {hasLines ? (
            <Button
              onPress={() => {
                // Copy is part of the one log viewer; it copies every line of the steps that ran.
                void navigator.clipboard?.writeText(logText(steps)).then(
                  () => setCopied('Copied the log.'),
                  () => setCopied('Copy did not work here. Select the lines instead.'),
                );
              }}
            >
              Copy
            </Button>
          ) : null}
          {copied ? (
            <span className="ds-job-log__count" role="status">
              {copied}
            </span>
          ) : null}
          <CheckRow label="Show timestamps" checked={stamps} onChange={setStamps} />
          {foldable.length ? (
            <ExpandAll
              what="steps and groups"
              allOpen={allOpen}
              allClosed={allClosed}
              onExpand={expandAll}
              onCollapse={collapseAll}
            />
          ) : null}
          {running ? (
            <CheckRow label="Follow" checked={follow} onChange={setFollow} />
          ) : null}
        </div>
      </header>
      {!hasLines ? (
        <p className="ds-job-log__empty">{emptyText}</p>
      ) : (
        <ol className="ds-job-log__steps">
          {steps.map((s) => (
            <StepRow
              key={s.n}
              jobId={jobId}
              step={s}
              open={open.has(s.n)}
              onFlip={() => flip(s.n)}
              groups={groups}
              onGroup={flipGroup}
              stamps={stamps}
              query={query}
              current={currentHit?.step === s.n ? currentHit.no : undefined}
              endRef={s.kind === 'running' ? lastLine : undefined}
              loadingText={loadingText}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/** The text with the query marked. */
export function LogMarked({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const parts: ReactNode[] = [];
  const low = text.toLowerCase();
  const ql = q.toLowerCase();
  let at = 0;
  for (let i = low.indexOf(ql); i >= 0; i = low.indexOf(ql, at)) {
    if (i > at) parts.push(text.slice(at, i));
    parts.push(
      <mark key={i} className="ds-job-log__mark">
        {text.slice(i, i + q.length)}
      </mark>,
    );
    at = i + q.length;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

/** Every line of the log as text, step by step (Copy). */
function logText(steps: readonly JobLogStepData[]): string {
  return steps
    .filter((s) => s.lineCount > 0)
    .flatMap((s) => [
      `## ${s.name}`,
      ...s.items.flatMap((it) =>
        it.type === 'line'
          ? [it.line.text]
          : [it.group.head.text, ...it.group.lines.map((l) => l.text)],
      ),
    ])
    .join('\n');
}

function groupOf(s: JobLogStepData, no: number): JobLogGroup | undefined {
  for (const it of s.items)
    if (it.type === 'group' && it.group.lines.some((l) => l.no === no)) return it.group;
  return undefined;
}

function StepRow({
  jobId,
  step,
  open,
  onFlip,
  groups,
  onGroup,
  stamps,
  query,
  current,
  endRef,
  loadingText,
}: {
  jobId: number;
  step: JobLogStepData;
  loadingText: string;
  open: boolean;
  onFlip: () => void;
  groups: ReadonlySet<string>;
  onGroup: (key: string) => void;
  stamps: boolean;
  query: string;
  current: number | undefined;
  /** The mark after the last line of a running step, which Follow scrolls the page to. */
  endRef: RefObject<HTMLDivElement | null> | undefined;
}) {
  const canOpen = step.lineCount > 0 || step.loaded === false;
  const bodyId = `jl-body-${jobId}-${step.n}`;
  return (
    <li
      id={`jl-step-${jobId}-${step.n}`}
      className="ds-job-log__step"
      data-kind={step.kind}
      data-open={open && canOpen ? '' : undefined}
    >
      <button
        type="button"
        className="ds-job-log__step-head"
        aria-expanded={canOpen ? open : undefined}
        aria-controls={bodyId}
        disabled={!canOpen}
        onClick={onFlip}
      >
        <JobLogIcon kind={step.kind} word={step.stateWord} />
        <span className="ds-job-log__step-name">{step.name}</span>
        <span className="ds-job-log__step-time">{step.time}</span>
        <span className="ds-job-log__step-chev" aria-hidden="true">
          {canOpen ? (open ? '▾' : '▸') : ''}
        </span>
      </button>
      {open && canOpen ? (
        <div id={bodyId} className="ds-job-log__lines">
          {step.loaded === false || step.loading ? (
            <p className="ds-job-log__empty" role="status">
              {loadingText}
            </p>
          ) : null}
          {step.items.map((it) =>
            it.type === 'line' ? (
              <Line
                key={it.line.no}
                jobId={jobId}
                step={step.n}
                line={it.line}
                stamps={stamps}
                query={query}
                current={current === it.line.no}
              />
            ) : (
              <Group
                key={it.group.id}
                jobId={jobId}
                step={step.n}
                group={it.group}
                open={groups.has(`${step.n}:${it.group.id}`)}
                onFlip={() => onGroup(`${step.n}:${it.group.id}`)}
                stamps={stamps}
                query={query}
                current={current}
              />
            ),
          )}
          {step.kind === 'running' ? (
            <div className="ds-job-log__live" ref={endRef}>
              live
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Group({
  jobId,
  step,
  group,
  open,
  onFlip,
  stamps,
  query,
  current,
}: {
  jobId: number;
  step: number;
  group: JobLogGroup;
  open: boolean;
  onFlip: () => void;
  stamps: boolean;
  query: string;
  current: number | undefined;
}) {
  return (
    <div className="ds-job-log__group" data-open={open ? '' : undefined}>
      <Line
        jobId={jobId}
        step={step}
        line={group.head}
        stamps={stamps}
        query={query}
        current={current === group.head.no}
        toggle={{ open, onFlip, count: group.lines.length }}
      />
      {open
        ? group.lines.map((l) => (
            <Line
              key={l.no}
              jobId={jobId}
              step={step}
              line={l}
              stamps={stamps}
              query={query}
              current={current === l.no}
              inGroup
            />
          ))
        : null}
    </div>
  );
}

function Line({
  jobId,
  step,
  line,
  stamps,
  query,
  current,
  inGroup = false,
  toggle,
}: {
  jobId: number;
  step: number;
  line: JobLogLine;
  stamps: boolean;
  query: string;
  current: boolean;
  inGroup?: boolean;
  toggle?: { open: boolean; onFlip: () => void; count: number } | undefined;
}) {
  const id = `jl-${jobId}-${step}-${line.no}`;
  return (
    <div
      id={id}
      className="ds-job-log__line"
      data-kind={line.kind}
      data-current={current ? '' : undefined}
      data-in-group={inGroup ? '' : undefined}
    >
      <a
        className="ds-job-log__no"
        href={`#step:${step}:${line.no}`}
        aria-label={`Line ${line.no}`}
      >
        {line.no}
      </a>
      {stamps ? <span className="ds-job-log__ts">{line.ts}</span> : null}
      {toggle ? (
        <button
          type="button"
          className="ds-job-log__text ds-job-log__text--group"
          aria-expanded={toggle.open}
          onClick={toggle.onFlip}
        >
          <span aria-hidden="true" className="ds-job-log__tri">
            {toggle.open ? '▼' : '▶'}
          </span>
          <LogMarked text={line.text} query={query} />
          <span className="ds-job-log__gcount"> ({toggle.count} lines)</span>
        </button>
      ) : (
        <span className="ds-job-log__text">
          <LogMarked text={line.text} query={query} />
        </span>
      )}
    </div>
  );
}
