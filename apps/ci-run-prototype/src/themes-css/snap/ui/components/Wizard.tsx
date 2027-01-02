// Component 4: the shared wizard (UX-5, UX-30, UX-54). Current step, locks, Stop, busy and Done live HERE.
// A page passes data only: the phase it reads from the server, the steps, the primary and the step content.
// The ten phases are the ten states of the wizard harness (scripts/design/wizard-behaviour.ts).
import { useEffect, useId, useState, type ReactNode } from 'react';
import { ActionBar } from './ActionBar';
import { Button } from './Button';
import { DownloadProgress } from './DownloadProgress';
import { PhaseProgress, Progress, type ProgressPhaseData } from './Progress';
import { Terminal, type TerminalRow } from './Terminal';

/** One progress event (the `ProgressEvent` of @crsp/contract, structurally). The page passes them; the wizard draws. */
export interface LiveEvent extends TerminalRow {
  phase: string;
  phaseIndex: number;
  phaseCount: number;
  phaseWeight: number;
  pct: number | null;
  reason?: string | undefined;
  bytes?: number | undefined;
  total?: number | undefined;
  rate?: number | undefined;
  etaSec?: number | undefined;
}

/** The phases the events so far describe, one per index. */
export function phasesOf(events: readonly LiveEvent[]): ProgressPhaseData[] {
  const out: ProgressPhaseData[] = [];
  for (const e of events) {
    const count = Math.max(e.phaseCount, e.phaseIndex + 1);
    while (out.length < count) out.push({ name: '', weight: 1, pct: 0 });
    out[e.phaseIndex] = {
      name: e.phase,
      weight: e.phaseWeight,
      pct: e.pct,
      reason: e.reason,
    };
  }
  return out;
}

export type WizardPhase =
  | 'loading'
  | 'first-run'
  | 'planning'
  | 'ready-to-review'
  | 'running'
  | 'paused'
  | 'stopped'
  | 'failed'
  | 'done'
  | 'done-after-reload';

/** How the step names are laid out (component 4): a row (bar, the default), a column of lines (list), or a side column (rail). Behaviour is the same in all three. */
export type WizardStepsVariant = 'bar' | 'list' | 'rail';

/** One line of the wizard's progress list: what each part of the work is doing. */
export interface WizardProgressRow {
  name: string;
  status: 'done' | 'active' | 'later' | 'failed' | 'skipped';
  /** One more line of words: the reason of a failed row, or what an active row is doing (CRSP497). */
  detail?: string | undefined;
}

/** The glyph and the word of each status of the progress list. A status is never colour alone (UX-58). */
export const WIZARD_PROGRESS: Record<
  WizardProgressRow['status'],
  { glyph: string; word: string }
> = {
  done: { glyph: '✓', word: 'done' },
  active: { glyph: '▍', word: 'working' },
  later: { glyph: '○', word: 'waiting' },
  failed: { glyph: '✕', word: 'failed' },
  skipped: { glyph: '–', word: 'skipped' },
};

export interface WizardPrimary {
  label: string;
  onPress: () => void;
  /** Shown beside a disabled primary, and the busy words while the work runs. */
  busyLabel?: string | undefined;
  disabled?: boolean | undefined;
  reason?: string | undefined;
  /** `danger` for a step that deletes something (the Confirm of a removal). */
  kind?: 'danger' | undefined;
}

export interface WizardProps {
  /** No Back button: a step that cannot be gone back to (Joining and Done of Add a machine, LOOK369). */
  noBack?: boolean | undefined;
  /** A second action on Done, beside Back, when the primary goes on to another job (LOOK369). */
  doneSecondary?: { label: string; onPress: () => void } | undefined;
  /** The wizard's name, used for landmarks. */
  name: string;
  /** Step names. A wizard that changes something ends with Review, the work, Done (UX-30). */
  steps: readonly string[];
  /** Index of the current step. */
  current: number;
  phase: WizardPhase;
  /** What the current step is still reading ("Reading the controller"). Loading is a state of the current step,
   * never a step of its own: one wait line, the primary locked, Back free, no step checked (UX-38). `steps` never
   * lists it. */
  reading?: string | undefined;
  /** The work step's live line: the item in hand, n of N, the time left (UX-29). */
  progress?:
    { text: string; value?: number | undefined; max?: number | undefined } | undefined;
  /** The live events of the work step (UX-88 to UX-90): the wizard draws the terminal, the download line and the
   * weighted bar from them, and keeps the terminal after the work ends. `progress` is the fallback without events. */
  live?: readonly LiveEvent[] | undefined;
  /** Whether the command log of `live` starts open (default true). A wizard whose step words say what runs passes
   * false: the log starts closed behind its button (CRSP514). */
  liveOpen?: boolean | undefined;
  canStop?: boolean | undefined;
  /** Stop was pressed and the work has not ended yet. */
  stopping?: boolean | undefined;
  onStop?: (() => void) | undefined;
  onBack?: (() => void) | undefined;
  /** The words of the left button when it is not Back: "Not now" on a Review that only asks (TRAY4). */
  backLabel?: string | undefined;
  /** A wizard whose work goes on without its window: Hide closes the window while it runs and stops nothing (TRAY4). */
  hide?: { label: string; onPress: () => void } | undefined;
  onStep?: ((index: number) => void) | undefined;
  /** The one primary of the current step (not used in running, paused, stopped, failed, done). */
  primary: WizardPrimary;
  /** The next action on Done, when it is not Start again ("Sign in with GitHub"). */
  donePrimary?: { label: string; onPress: () => void };
  onStartAgain?: (() => void) | undefined;
  /** The primary of a paused or stopped wizard when it is not Start again ("Restart this PC now", "Continue"). */
  endPrimary?: { label: string; onPress: () => void } | undefined;
  onTryAgain?: (() => void) | undefined;
  /** The first step the user acts on (a read-only step before it has no Back). */
  firstStep?: number | undefined;
  /** The index of the step that failed. Set with the phase `failed`, that step is marked failed and is not ticked. */
  failedAt?: number | undefined;
  /** Show "Nothing has changed yet." (on the Review step). */
  review?: boolean | undefined;
  /** What the current step does and what it does not touch, one plain sentence under the step names (CRSP497). */
  guide?: string | undefined;
  /** The words for the state a stored run is in, said once above the content. */
  stateNote?: string | undefined;
  /** Where the step names sit: `bar` (a row, the default), `list` (one per line) or `rail` (a side column). A layout picks it; the locks, Stop and busy are the same. */
  stepsVariant?: WizardStepsVariant | undefined;
  /** A result picture (a pot, a badge) drawn after the step content once the wizard is done. Decorative: the words carry the result. */
  picture?: ReactNode;
  /** What each part of the work is doing, one line per part (glyph, name, state word), drawn by the wizard under the live line. */
  progressList?: readonly WizardProgressRow[] | undefined;
  /** The wizard sits on a screen whose own primary is elsewhere: its buttons are default, never primary (UX-4). */
  embedded?: boolean | undefined;
  children: ReactNode;
}

const END: readonly WizardPhase[] = ['done', 'done-after-reload', 'stopped', 'failed'];

function LivePart({
  events,
  running,
  statusId,
  startOpen = true,
}: {
  events: readonly LiveEvent[];
  running: boolean;
  statusId: string;
  startOpen?: boolean | undefined;
}) {
  const [open, setOpen] = useState(startOpen);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const last = events[events.length - 1];
  if (!last) return null;
  const phases = phasesOf(events);
  const phaseSince = [...events]
    .reverse()
    .findIndex((e) => e.phaseIndex !== last.phaseIndex);
  const started =
    (phaseSince < 0 ? events[0] : events[events.length - phaseSince])?.ts ?? last.ts;
  return (
    <div className="ds-stack" data-layout-group>
      {running ? (
        <PhaseProgress
          phases={phases}
          current={last.phaseIndex}
          statusId={statusId}
          elapsedSec={Math.max(0, Math.round((now - started) / 1000))}
        />
      ) : null}
      {running && last.bytes !== undefined ? (
        <DownloadProgress
          bytes={last.bytes}
          total={last.total}
          rate={last.rate}
          etaSec={last.etaSec}
        />
      ) : null}
      <Terminal rows={events} open={open} onToggle={setOpen} />
    </div>
  );
}

export function Wizard(p: WizardProps) {
  const runId = useId();
  const hasLive = (p.live?.length ?? 0) > 0;
  const last = p.steps.length - 1;
  const locked = p.phase === 'running' || p.phase === 'loading';
  const atEnd = END.includes(p.phase);
  // The live log sits before the step content while the job runs and after it at the end, so the result comes first (LOOK369).
  const livePart =
    hasLive && (p.phase === 'running' || p.phase === 'paused' || atEnd) ? (
      <LivePart
        events={p.live ?? []}
        running={p.phase === 'running'}
        statusId={`${runId}-line`}
        startOpen={p.liveOpen ?? true}
      />
    ) : null;
  const failedStep = p.phase === 'failed' ? p.failedAt : undefined;
  const current =
    failedStep !== undefined
      ? failedStep
      : atEnd && p.phase !== 'failed'
        ? last
        : p.current;
  const isDone = p.phase === 'done' || p.phase === 'done-after-reload';

  // A wizard inside a screen that has its own primary (a machine page) draws default buttons (UX-4).
  const kind = p.embedded ? 'default' : 'primary';
  let primary: ReactNode;
  if (p.phase === 'loading') {
    primary = (
      <Button
        kind={kind}
        part={p.embedded ? 'primary' : undefined}
        disabled
        reason={p.reading ?? 'Reading'}
        reasonIsWait
      >
        {p.primary.label}
      </Button>
    );
  } else if (p.phase === 'running') {
    primary = (
      <Button
        kind={p.primary.kind ?? kind}
        part={p.embedded ? 'primary' : undefined}
        busy
        busyLabel={p.primary.busyLabel ?? 'Working'}
        disabled
        describedBy={`${runId}-line`}
      >
        {p.primary.label}
      </Button>
    );
  } else if (isDone) {
    primary = p.donePrimary ? (
      <Button
        kind={kind}
        part={p.embedded ? 'primary' : undefined}
        onPress={p.donePrimary.onPress}
      >
        {p.donePrimary.label}
      </Button>
    ) : (
      <Button
        kind={kind}
        part={p.embedded ? 'primary' : undefined}
        onPress={p.onStartAgain}
      >
        Start again
      </Button>
    );
  } else if (p.phase === 'stopped' || p.phase === 'paused') {
    primary = (
      <Button
        kind={kind}
        part={p.embedded ? 'primary' : undefined}
        onPress={p.endPrimary?.onPress ?? p.onStartAgain}
      >
        {p.endPrimary?.label ?? 'Start again'}
      </Button>
    );
  } else if (p.phase === 'failed') {
    primary = (
      <Button
        kind={kind}
        part={p.embedded ? 'primary' : undefined}
        onPress={p.onTryAgain}
      >
        Try again
      </Button>
    );
  } else {
    primary = (
      <Button
        kind={p.primary.kind ?? kind}
        part={p.embedded ? 'primary' : undefined}
        onPress={p.primary.onPress}
        disabled={p.primary.disabled}
        reason={p.primary.reason}
      >
        {p.primary.label}
      </Button>
    );
  }

  const showBack = (!locked || p.phase === 'loading') && !p.noBack;
  const canStopNow = p.phase === 'running' && p.canStop;

  return (
    <div
      className="ds-wizard"
      data-phase={p.phase}
      data-steps-variant={p.stepsVariant ?? 'bar'}
      role="group"
      aria-label={p.name}
    >
      <ol className="ds-steps" aria-label="Steps" data-layout-group>
        {p.steps.map((name, i) => {
          const standing = i < current ? 'done' : i === current ? 'now' : 'later';
          const pressable =
            standing === 'done' && !locked && p.phase !== 'paused' && Boolean(p.onStep);
          return (
            <li key={name} className="ds-steps__item" data-standing={standing}>
              <button
                type="button"
                className="ds-steps__button"
                data-failed={i === failedStep || undefined}
                aria-current={standing === 'now' ? 'step' : undefined}
                disabled={!pressable && standing !== 'now'}
                onClick={() => p.onStep?.(i)}
              >
                <span className="ds-steps__n" aria-hidden="true">
                  {i === failedStep ? '✕' : standing === 'done' ? '✓' : i + 1}
                </span>{' '}
                {name}
              </button>
            </li>
          );
        })}
      </ol>
      {/* LOOK421 (N14): the step content and the action bar share one box under the step row. A sticky bar can never leave its
          box, so it sits below the step row (never over it) and after the content, at every width. */}
      <div className="ds-wizard__main" data-layout-group>
        <div className="ds-wizard__body" data-layout-group>
          {p.guide && p.phase !== 'loading' ? (
            <p className="ds-text ds-wizard__guide" data-wizard-guide>
              {p.guide}
            </p>
          ) : null}
          {p.stateNote ? <p className="ds-text">{p.stateNote}</p> : null}
          {p.phase === 'loading' ? <Progress label={p.reading ?? 'Reading'} /> : null}
          {p.phase === 'running' && !hasLive ? (
            <div className="ds-stack" data-gap="tight" data-layout-group>
              <p className="ds-text" role="status" id={`${runId}-line`}>
                {p.progress?.text ?? p.primary.busyLabel ?? 'Working'}
              </p>
              <Progress
                label={p.progress?.text ?? p.primary.busyLabel ?? 'Working'}
                value={p.progress?.value}
                max={p.progress?.max}
              />
            </div>
          ) : null}
          {!atEnd ? livePart : null}
          {p.progressList && p.progressList.length > 0 && p.phase !== 'loading' ? (
            <ol className="ds-wizard__progress" aria-label="Progress">
              {p.progressList.map((row) => (
                <li
                  key={row.name}
                  className="ds-wizard__progress-row"
                  data-status={row.status}
                >
                  <span className="ds-wizard__progress-glyph" aria-hidden="true">
                    {WIZARD_PROGRESS[row.status].glyph}
                  </span>
                  <span>{row.name}</span>
                  <span className="ds-wizard__progress-word">
                    {WIZARD_PROGRESS[row.status].word}
                  </span>
                  {row.detail ? (
                    <span className="ds-wizard__progress-detail">{row.detail}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : null}
          {p.phase !== 'loading' ? (
            <div
              className="ds-wizard__step"
              data-done={isDone || undefined}
              data-wizard-done={atEnd || undefined}
            >
              {p.children}
            </div>
          ) : null}
          {p.picture && isDone ? (
            <div className="ds-wizard__picture" aria-hidden="true">
              {p.picture}
            </div>
          ) : null}
          {atEnd ? livePart : null}
          {p.review && !atEnd && p.phase !== 'running' && p.phase !== 'loading' ? (
            <p className="ds-text">Nothing has changed yet.</p>
          ) : null}
        </div>
        <ActionBar
          label={`${p.name} actions`}
          sticky={!p.embedded}
          secondary={
            showBack ||
            canStopNow ||
            (p.phase === 'running' && p.hide) ||
            (isDone && p.doneSecondary) ? (
              <>
                {showBack ? (
                  <Button
                    part="back"
                    onPress={p.onBack}
                    disabled={p.phase !== 'loading' && current <= (p.firstStep ?? 0)}
                  >
                    {p.backLabel ?? 'Back'}
                  </Button>
                ) : null}
                {p.phase === 'running' && p.hide ? (
                  <Button part="other" onPress={p.hide.onPress}>
                    {p.hide.label}
                  </Button>
                ) : null}
                {isDone && p.doneSecondary ? (
                  <Button part="other" onPress={p.doneSecondary.onPress}>
                    {p.doneSecondary.label}
                  </Button>
                ) : null}
                {canStopNow ? (
                  <Button
                    part="stop"
                    kind="stop"
                    onPress={p.onStop}
                    busy={p.stopping}
                    busyLabel="Stopping"
                  >
                    Stop
                  </Button>
                ) : null}
              </>
            ) : undefined
          }
          primary={primary}
        />
      </div>
    </div>
  );
}
