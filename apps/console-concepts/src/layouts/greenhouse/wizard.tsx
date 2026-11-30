// Greenhouse: Add a machine, a vine and a pot. The five steps are nodes on a stem, the body is one tray, and an empty
// pot fills as the join proceeds. The planter is the picture; the Live progress lines are the truth. Setup: no jobs.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SystemChoice, WizardProgress, WizardState } from '../../data.ts';
import type { P } from './common.tsx';
import { Plant, Tag, type PlantKind } from './parts.tsx';

type Phase = 'first-run' | 'running' | 'paused' | 'stopped' | 'failed' | 'done';

const NODE: Record<'done' | 'current' | 'later' | 'failed' | 'stopped', string> = {
  done: '✓',
  current: '▶',
  later: '·',
  failed: '✗',
  stopped: '■',
};

/** The plant the progress has grown: nothing, a seed, a sprout, a full plant. */
function kindOf(progress: readonly WizardProgress[], phase: Phase): PlantKind {
  if (phase === 'failed') return 'failure';
  const n = progress.filter((x) => x.status === 'done').length;
  return n === 0 ? 'empty' : n === 1 ? 'seed' : n === 2 ? 'starting' : 'success';
}

function Pot({
  progress,
  phase,
  words,
  fresh,
  pauseWord,
}: {
  progress: readonly WizardProgress[];
  phase: Phase;
  words: boolean;
  fresh: boolean;
  pauseWord: string;
}) {
  const kind = kindOf(progress, phase);
  return (
    <div
      className="gh-vinepot"
      data-words={words ? 'true' : 'false'}
      data-dim={phase === 'stopped' ? 'true' : undefined}
      data-fresh={fresh && kind === 'success' ? 'true' : undefined}
      aria-hidden="true"
    >
      <div className="gh-vinepot__pot">
        <Plant kind={kind} rows={5} dim={phase === 'stopped'} />
      </div>
      {words ? (
        <ul className="gh-vinepot__words">
          {progress.map((x) => (
            <li key={x.name} data-status={x.status}>
              <span>
                {x.status === 'done'
                  ? '✓'
                  : x.status === 'failed'
                    ? '✗'
                    : x.status === 'active'
                      ? '▶'
                      : '·'}
              </span>{' '}
              {x.name}
            </li>
          ))}
        </ul>
      ) : null}
      {phase === 'paused' ? <p className="gh-small">⏸ {pauseWord}</p> : null}
    </div>
  );
}

/** The flower of a finished join appears once (300 ms); after a reload the plant is simply there. */
function useFreshOnce(on: boolean): boolean {
  const [fresh] = useState(() => {
    if (!on) return false;
    try {
      const seen = window.sessionStorage.getItem('gh-wizard-bloomed') === '1';
      return !seen;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!on) return;
    try {
      window.sessionStorage.setItem('gh-wizard-bloomed', '1');
    } catch {
      /* storage may be blocked in a preview */
    }
  }, [on]);
  return fresh;
}

export function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref } = p;
  const w = data.wizard;
  const w2 = ui.wizardWords;
  const st: WizardState = w.states[wizardState];
  const [system, setSystem] = useState<SystemChoice>('linux');
  const [how, setHow] = useState<string>(w.methods[0]?.id ?? 'copy');
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setPaused(false);
    setStopped(false);
  }, [wizardState]);
  const phase: Phase =
    st.id === 'running' ? (stopped ? 'stopped' : paused ? 'paused' : 'running') : st.id;
  const fresh = useFreshOnce(phase === 'done');
  const progress = st.progress;
  const nodeOf = (i: number): keyof typeof NODE => {
    if (phase === 'done') return 'done';
    if (i < st.current) return 'done';
    if (i === st.current)
      return phase === 'failed' ? 'failed' : phase === 'stopped' ? 'stopped' : 'current';
    return 'later';
  };
  const copy = () => {
    try {
      void navigator.clipboard?.writeText(w.joinCommand[system]);
    } catch {
      /* the clipboard may be blocked in a preview */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };
  const joining = st.current === 3;
  const currentStep = w.steps[st.current];
  const potProps = { progress, phase, fresh, pauseWord: ui.graph.live.paused };
  const busy = phase === 'running' || phase === 'paused';

  return (
    <div className="gh-wizard" data-phase={phase}>
      <nav className="gh-vine" aria-label={w2.steps}>
        <ol>
          {w.steps.map((s, i) => {
            const n = nodeOf(i);
            return (
              <li
                key={s.id}
                data-node={n}
                aria-current={i === st.current ? 'step' : undefined}
                aria-disabled={n === 'later' ? 'true' : undefined}
              >
                <span className="gh-vine__node" aria-hidden="true">
                  {NODE[n]}
                </span>
                <span className="gh-vine__name">{s.name}</span>
              </li>
            );
          })}
        </ol>
        <p className="gh-vine__count" aria-hidden="true">
          {st.current + 1} / {w.steps.length}
        </p>
      </nav>

      <section className="gh-tray gh-wizard__body" aria-labelledby="gh-wizard-h">
        <h2 id="gh-wizard-h" className="gh-tray__title">
          {currentStep?.name}
        </h2>
        <nav aria-label={w2.stateLabel} className="gh-wizard__states">
          <ul className="gh-tags">
            {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
              <li key={k}>
                <Link
                  className="gh-tag"
                  to={wizardHref(k)}
                  aria-current={k === wizardState ? 'true' : undefined}
                >
                  {w.states[k].label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {st.current <= 2 ? (
          <>
            <fieldset className="gh-choice">
              <legend className="gh-strong">{w2.system}</legend>
              <div className="gh-cards">
                {w.systems.map((s) => (
                  <label
                    key={s.id}
                    className="gh-card"
                    data-on={system === s.id ? 'true' : 'false'}
                  >
                    <input
                      type="radio"
                      name="gh-system"
                      checked={system === s.id}
                      onChange={() => setSystem(s.id)}
                    />
                    <span className="gh-card__name">{s.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="gh-choice">
              <legend className="gh-strong">{w2.how}</legend>
              <div className="gh-cards">
                {w.methods.map((m) => (
                  <label
                    key={m.id}
                    className="gh-card"
                    data-on={how === m.id ? 'true' : 'false'}
                  >
                    <input
                      type="radio"
                      name="gh-how"
                      checked={how === m.id}
                      onChange={() => setHow(m.id)}
                    />
                    <span className="gh-card__name">{m.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="gh-quiet">{w2.nothingChanged}</p>
            <p>{st.line}</p>
          </>
        ) : null}

        {joining ? (
          <>
            <div className="gh-vinepot--inline">
              <Pot {...potProps} words={false} />
            </div>
            <div className="gh-command">
              <div className="gh-command__head">
                <span className="gh-strong">{w2.command}</span>
                <button type="button" className="gh-btn" onClick={copy}>
                  {ui.actions.copy}
                  {copied ? ' ✓' : ''}
                </button>
              </div>
              <pre className="gh-command__box">{w.joinCommand[system]}</pre>
            </div>
            <p className="gh-code">
              <span className="gh-small gh-quiet">{w2.oneTimeCode}</span>
              <code className="gh-number gh-number--code">{w.oneTimeCode}</code>
              <span className="gh-small gh-quiet">{w.codeLine}</span>
            </p>
            <section aria-labelledby="gh-live-h" className="gh-live">
              <h3 id="gh-live-h" className="gh-strong">
                {w2.live}
                {phase === 'paused' ? (
                  <>
                    {' '}
                    <Tag role="note" glyph="⏸">
                      {ui.graph.live.paused}
                    </Tag>
                  </>
                ) : null}
              </h3>
              <ol className="gh-progress-list">
                {progress.map((x, i) => {
                  const active = x.status === 'active';
                  return (
                    <li
                      key={x.name}
                      data-status={x.status}
                      data-frozen={phase === 'stopped' ? 'true' : undefined}
                    >
                      <span aria-hidden="true">
                        {x.status === 'done'
                          ? '✓'
                          : x.status === 'failed'
                            ? '✗'
                            : active
                              ? '▶'
                              : '·'}
                      </span>{' '}
                      {x.name}
                      {active && phase === 'running' ? (
                        <span className="gh-caret" aria-hidden="true">
                          {' '}
                          ▌
                        </span>
                      ) : null}
                      {i === 0 && x.status === 'failed' ? null : null}
                    </li>
                  );
                })}
              </ol>
            </section>
            {phase === 'failed' ? (
              <p className="gh-failed">{st.line}</p>
            ) : phase === 'stopped' ? (
              <>
                <p className="gh-quiet">{w2.nothingChanged}</p>
                <p>{st.line}</p>
              </>
            ) : (
              <p>{st.line}</p>
            )}
          </>
        ) : null}

        {st.current === 4 ? (
          <>
            <div className="gh-vinepot--inline">
              <Pot {...potProps} words={false} />
            </div>
            <p className="gh-strong">{currentStep?.line}</p>
            <dl className="gh-lines">
              <div>
                <dt>{ui.columns.machine}</dt>
                <dd>{st.line.split(' ')[0]}</dd>
              </div>
              <div>
                <dt>{w2.system}</dt>
                <dd>{w.systems.find((s) => s.id === system)?.label}</dd>
              </div>
              <div>
                <dt>{ui.columns.state}</dt>
                <dd>
                  <Tag role="ok" glyph="✓">
                    {ui.machineState.online}
                  </Tag>
                </dd>
              </div>
            </dl>
          </>
        ) : null}

        <div className="gh-buttons">
          {st.id === 'done' ? (
            <Link className="gh-btn gh-btn--primary" to={p.href('machines')}>
              {st.primary}
            </Link>
          ) : phase === 'stopped' ? (
            <button
              type="button"
              className="gh-btn gh-btn--primary"
              onClick={() => setStopped(false)}
            >
              {ui.actions.startAgain}
            </button>
          ) : busy ? (
            <button
              type="button"
              className="gh-btn gh-btn--primary"
              disabled
              aria-busy="true"
            >
              {ui.busy.joining} …
            </button>
          ) : (
            <button type="button" className="gh-btn gh-btn--primary">
              {st.primary}
            </button>
          )}
          {st.stop && busy ? (
            <>
              <button type="button" className="gh-btn" onClick={() => setStopped(true)}>
                {st.stop}
              </button>
              <button
                type="button"
                className="gh-btn"
                onClick={() => setPaused((o) => !o)}
                aria-pressed={paused}
              >
                {paused ? ui.graph.live.resume : ui.graph.live.pause}
              </button>
            </>
          ) : null}
          {phase === 'failed' ? (
            <Link className="gh-link" to={wizardHref('first-run')}>
              {ui.actions.startAgain}
            </Link>
          ) : null}
        </div>
      </section>

      <aside className="gh-vinepot--side">
        <Pot {...potProps} words />
      </aside>
    </div>
  );
}
