// Component 123: log viewer (LOOK149, prototype `runs7.tsx` LogViewer). The steps of a job as folds, each with its log:
// line numbers that are links (a link to a line opens its step and marks the line), one search over every step (mark the
// matches, or show only the matching lines), the failed or running step open at first with the error line in view,
// error and warning lines marked by weight and colour (never colour alone, CORE-5), download progress and runner notes
// folded into one line with `Show all`, long lines wrapped (or scrolled when the person turns wrapping off), and a live
// step that follows its newest line until the person scrolls up. Data in; the page owns the stream.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { SearchBar, Segmented } from './Controls';
import { CheckRow } from './Fields';
import { formatDuration } from './format';
import { Pane } from './Pane';

export type LogKind = 'plain' | 'error' | 'warn' | 'notice' | 'group' | 'noise' | 'debug';
export interface LogLine {
  text: string;
  kind: LogKind;
}
export type LogStepState = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';
export interface LogStep {
  n: number;
  name: string;
  state: LogStepState;
  secs: number;
  /** Set-up and clean-up steps fold together under one line. */
  quiet?: boolean | undefined;
  lines: readonly LogLine[];
}

const GLYPH: Record<LogStepState, string> = {
  pending: '·',
  running: '▶',
  passed: '✓',
  failed: '✕',
  skipped: '–',
};
type Mode = 'highlight' | 'only';
const isNoise = (l: LogLine) => l.kind === 'noise' || l.kind === 'debug';

/** The line to bring into view: the first error line of the first failed step, as `step:line` (1-based). */
export function firstErrorTarget(steps: readonly LogStep[]): string {
  const s = steps.find((x) => x.state === 'failed');
  if (!s) return '';
  const i = s.lines.findIndex((l) => l.kind === 'error');
  return `${s.n}:${i < 0 ? Math.max(1, s.lines.length) : i + 1}`;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function StepLog({
  step,
  q,
  mode,
  all,
  wrap,
  open,
  onToggle,
  target,
  live,
  lineHref,
  onShowAll,
}: {
  step: LogStep;
  q: string;
  mode: Mode;
  all: boolean;
  wrap: boolean;
  open: boolean;
  onToggle: (o: boolean) => void;
  target: string;
  live: boolean;
  lineHref: (step: number, line: number) => string;
  onShowAll: () => void;
}) {
  const needle = q.trim().toLowerCase();
  const hit = (l: LogLine) => needle !== '' && l.text.toLowerCase().includes(needle);
  const box = useRef<HTMLPreElement>(null);
  const [follow, setFollow] = useState(true);
  const [seen, setSeen] = useState(step.lines.length);
  const count = step.lines.length;
  useEffect(() => {
    const el = box.current;
    if (live && follow && el) {
      el.scrollTop = el.scrollHeight;
      setSeen(count);
    }
  }, [count, live, follow]);
  const rows: ReactNode[] = [];
  let hidden = 0;
  const flush = (at: number) => {
    if (hidden > 0) {
      rows.push(
        <p key={`h${at}`} className="ds-log__folded">
          {hidden} {plural(hidden, 'line', 'lines')} hidden: download progress and runner
          notes. <Button onPress={onShowAll}>Show all</Button>
        </p>,
      );
      hidden = 0;
    }
  };
  step.lines.forEach((l, i) => {
    const isHit = hit(l);
    if (needle && mode === 'only' && !isHit) return;
    if (isNoise(l) && !all && !isHit) {
      hidden += 1;
      return;
    }
    flush(i);
    const id = `${step.n}:${i + 1}`;
    rows.push(
      <div
        key={i}
        className="ds-log__line"
        id={`L${step.n}-${i + 1}`}
        data-kind={l.kind}
        data-hit={isHit || undefined}
        data-target={target === id || undefined}
      >
        <Link
          className="ds-link ds-log__no"
          to={lineHref(step.n, i + 1)}
          aria-label={`Link to line ${i + 1} of step ${step.n}`}
        >
          {i + 1}
        </Link>
        <span className="ds-log__text">{l.text}</span>
      </div>,
    );
  });
  flush(count);
  const matches = needle ? step.lines.filter(hit).length : 0;
  return (
    <details
      className="ds-logstep"
      data-state={step.state}
      open={open}
      onToggle={(e) => onToggle(e.currentTarget.open)}
    >
      <summary>
        <span aria-hidden="true">{GLYPH[step.state]}</span>
        <span>{step.n}</span>
        <span>
          {step.name}
          {matches ? ` (${matches} ${plural(matches, 'match', 'matches')})` : ''}
        </span>
        <span>
          {step.state === 'pending'
            ? ''
            : step.state === 'skipped'
              ? 'skipped'
              : formatDuration(step.secs)}
        </span>
      </summary>
      {count === 0 && !live ? (
        <p className="ds-log__empty">
          {step.state === 'pending' ? 'Has not started.' : 'Wrote nothing.'}
        </p>
      ) : (
        <>
          <pre
            ref={box}
            className="ds-log"
            data-live={live || undefined}
            data-wrap={wrap ? 'on' : 'off'}
            aria-label={`Log of step ${step.name}`}
            onScroll={(e) => {
              if (!live) return;
              const el = e.currentTarget;
              const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
              setFollow(bottom);
              if (bottom) setSeen(count);
            }}
          >
            {rows}
          </pre>
          {live ? (
            <p className="ds-log__follow" aria-live="polite">
              {follow ? (
                <span>Following the live log. Scroll up to stop it from moving.</span>
              ) : (
                <>
                  <span>
                    Paused while you read. {Math.max(0, count - seen)} new lines wait.
                  </span>
                  <Button
                    onPress={() => {
                      const el = box.current;
                      if (el) el.scrollTop = el.scrollHeight;
                      setFollow(true);
                    }}
                  >
                    Jump to the latest line
                  </Button>
                </>
              )}
            </p>
          ) : null}
        </>
      )}
    </details>
  );
}

export function LogViewer({
  steps,
  target = '',
  lineHref = (step, line) => `?line=${step}:${line}`,
  title = 'Steps and log',
}: {
  /** The steps of the job with their lines; the running step's lines grow as the page passes more. */
  steps: readonly LogStep[];
  /** `step:line` to open and mark (from the address). Empty: the first error line of a failed step. */
  target?: string | undefined;
  /** The address a line number links to. */
  lineHref?: ((step: number, line: number) => string) | undefined;
  title?: string | undefined;
}) {
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('highlight');
  const [all, setAll] = useState(false);
  const [wrap, setWrap] = useState(true);
  const needle = q.trim().toLowerCase();
  const want = target || firstErrorTarget(steps);
  const [open, setOpen] = useState<Record<number, boolean>>(() => {
    const o: Record<number, boolean> = {};
    for (const s of steps) o[s.n] = s.state === 'failed' || s.state === 'running';
    const t = want.split(':')[0];
    if (t) o[Number(t)] = true;
    return o;
  });
  useEffect(() => {
    const t = target.split(':')[0];
    if (t) setOpen((o) => ({ ...o, [Number(t)]: true }));
  }, [target]);
  useEffect(() => {
    if (!want) return undefined;
    const [s, n] = want.split(':');
    const id = window.setTimeout(
      () => document.getElementById(`L${s}-${n}`)?.scrollIntoView?.({ block: 'center' }),
      60,
    );
    return () => window.clearTimeout(id);
  }, [want]);
  const stats = useMemo(() => {
    const hits = (s: LogStep) =>
      needle ? s.lines.filter((l) => l.text.toLowerCase().includes(needle)).length : 0;
    return {
      total: steps.reduce((a, s) => a + hits(s), 0),
      inSteps: steps.filter((s) => hits(s) > 0).length,
      noise: steps.reduce((a, s) => a + s.lines.filter(isNoise).length, 0),
    };
  }, [steps, needle]);
  const quiet = steps.filter((s) => s.quiet);
  const main = steps.filter((s) => !s.quiet);
  const liveN = steps.find((s) => s.state === 'running')?.n;
  const draw = (s: LogStep) => {
    const has = needle
      ? s.lines.some((l) => l.text.toLowerCase().includes(needle))
      : true;
    if (needle && mode === 'only' && !has) return null;
    return (
      <StepLog
        key={s.n}
        step={s}
        q={q}
        mode={mode}
        all={all}
        wrap={wrap}
        open={needle ? has : (open[s.n] ?? false)}
        onToggle={(o) => setOpen((p) => ({ ...p, [s.n]: o }))}
        target={want}
        live={s.n === liveN}
        lineHref={lineHref}
        onShowAll={() => setAll(true)}
      />
    );
  };
  return (
    <Pane title={title} count={steps.length}>
      <div className="ds-log__toolbar">
        <SearchBar
          value={q}
          onChange={setQ}
          label="Search all steps"
          placeholder="error, timeout, a file name"
        />
        <Segmented<Mode>
          label="What the search shows"
          allLabel={null}
          value={mode}
          onChange={(v) => setMode(v === '' ? 'highlight' : v)}
          options={[
            { value: 'highlight', label: 'Mark matches' },
            { value: 'only', label: 'Only matching lines' },
          ]}
        />
      </div>
      <p className="ds-log__note" aria-live="polite">
        {needle
          ? stats.total
            ? `${stats.total} ${plural(stats.total, 'match', 'matches')} in ${stats.inSteps} of ${steps.length} steps.`
            : 'No match in any step.'
          : `${steps.length} steps. The failed or running step is open.`}
      </p>
      <CheckRow
        label={`Show download progress and runner notes (${stats.noise} lines)`}
        checked={all}
        onChange={setAll}
      />
      <CheckRow label="Wrap long lines" checked={wrap} onChange={setWrap} />
      {main.map(draw)}
      {quiet.length ? (
        <details className="ds-details">
          <summary>
            Set up and clean-up ({quiet.length} steps,{' '}
            {formatDuration(quiet.reduce((a, s) => a + s.secs, 0))})
          </summary>
          {quiet.map(draw)}
        </details>
      ) : null}
    </Pane>
  );
}
