// The job log's line part (LOOK201, moved into the shared UI by LOOK211, split from JobLog by LOOK297): the data types of a
// log, the state icon, the marked text, and the numbered lines of one step with `##[group]` sections that open. It draws
// no step list and no tools: a step is a row of the shared RowTimeline, which opens its lines under it (`LogLines`).
import type { ReactNode, RefObject } from 'react';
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

/** The state as a glyph with its word for screen readers (colour never stands alone). */
export function JobLogIcon({ kind, word }: { kind: StatusKind; word: string }) {
  return <Status kind={kind} word={word} iconOnly />;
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
export function logText(steps: readonly JobLogStepData[]): string {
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

export function groupOf(s: JobLogStepData, no: number): JobLogGroup | undefined {
  for (const it of s.items)
    if (it.type === 'group' && it.group.lines.some((l) => l.no === no)) return it.group;
  return undefined;
}

/** One step's lines (numbered, groups that open): under its step row, in the timeline or in the plain list. */
export function LogLines({
  jobId,
  step,
  groups,
  onGroup,
  stamps,
  query,
  current,
  endRef,
  loadingText,
}: {
  jobId: string | number;
  step: JobLogStepData;
  groups: ReadonlySet<string>;
  onGroup: (key: string) => void;
  stamps: boolean;
  query: string;
  current: number | undefined;
  endRef: RefObject<HTMLDivElement | null> | undefined;
  loadingText: string;
}) {
  const bodyId = `jl-body-${jobId}-${step.n}`;
  return (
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
  jobId: string | number;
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
  jobId: string | number;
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
