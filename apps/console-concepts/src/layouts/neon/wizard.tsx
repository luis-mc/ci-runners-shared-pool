// Neon: Setup > Machines > Add a machine (design/neon.md, 3.8). A step track, one step card, buttons at its foot.
// A Setup screen: no live jobs. The one thing that glows is the work that runs now (the disc, the dot, the busy button).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { WizardState } from '../../data.ts';
import { Btn, type P } from './parts.tsx';

type Phase = 'past' | 'now' | 'later';

function Track({
  p,
  st,
  step,
  failed,
  working,
  onPick,
  back,
}: {
  p: P;
  st: WizardState;
  step: number;
  failed: boolean;
  working: boolean;
  onPick: (i: number) => void;
  back: boolean;
}) {
  const w = p.data.wizard;
  const total = w.steps.length;
  return (
    <div className="nn-track-wrap">
      <ol className="nn-steps" aria-label={p.ui.wizardWords.steps}>
        {w.steps.map((s, i) => {
          const phase: Phase = i < step ? 'past' : i === step ? 'now' : 'later';
          const disc = (
            <span
              className="nn-disc"
              data-p={phase}
              data-failed={failed && phase === 'now' ? 'true' : undefined}
              data-glow={working && phase === 'now' ? 'true' : undefined}
              aria-hidden="true"
            >
              {phase === 'past' ? '✓' : failed && phase === 'now' ? '✕' : i + 1}
            </span>
          );
          const name = <span className="nn-steps__name">{s.name}</span>;
          return (
            <li key={s.id} data-p={phase}>
              {phase === 'past' ? (
                back ? (
                  <button
                    type="button"
                    className="nn-steps__link"
                    onClick={() => onPick(i)}
                  >
                    {disc}
                    {name}
                  </button>
                ) : (
                  <Link className="nn-steps__link" to={p.wizardHref('first-run')}>
                    {disc}
                    {name}
                  </Link>
                )
              ) : (
                <span
                  className="nn-steps__link"
                  aria-current={phase === 'now' ? 'step' : undefined}
                  aria-disabled={phase === 'later' ? 'true' : undefined}
                >
                  {disc}
                  {name}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="nn-steps__now">
        {step + 1} / {total} {w.steps[step]?.name}
      </p>
      <span className="nn-sr">{st.label}</span>
    </div>
  );
}

function Command({ p, system }: { p: P; system: 'linux' | 'windows' | 'macos' }) {
  const w = p.data.wizard;
  const cmd = w.joinCommand[system];
  return (
    <div className="nn-cmdbox">
      <button
        type="button"
        className="nn-btn nn-btn--plain nn-cmdbox__copy"
        onClick={() => {
          try {
            void navigator.clipboard?.writeText(cmd);
          } catch {
            // The clipboard is not available here.
          }
        }}
      >
        {p.ui.actions.copy}
      </button>
      <code className="nn-cmdbox__c">
        <span aria-hidden="true" className="nn-accent">
          ❯
        </span>{' '}
        {cmd}
      </code>
    </div>
  );
}

export function AddMachine(p: P) {
  const { data, ui, wizardState } = p;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const ww = ui.wizardWords;
  const running = st.id === 'running';
  const done = st.id === 'done';
  const [local, setLocal] = useState<{ key: string; step: number; retry: boolean }>({
    key: st.id,
    step: st.current,
    retry: false,
  });
  // A new state in the address starts at its own step.
  const mine =
    local.key === st.id ? local : { key: st.id, step: st.current, retry: false };
  const step = mine.step;
  const retry = mine.retry;
  const failed = st.id === 'failed' && !retry;
  const free = st.id === 'first-run' || retry;
  const [system, setSystem] = useState<'linux' | 'windows' | 'macos' | null>(null);
  const [how, setHow] = useState<string | null>(null);
  const set = (next: { step: number; retry?: boolean }) =>
    setLocal({ key: st.id, step: next.step, retry: next.retry ?? mine.retry });
  const showProgress = (step >= 3 && !retry) || done;
  const needsPick =
    free && ((step === 0 && system === null) || (step === 1 && how === null));
  return (
    <div className="nn-wizard">
      <Track
        p={p}
        st={st}
        step={step}
        failed={failed}
        working={running}
        onPick={(i) => set({ step: i })}
        back={free}
      />
      <section
        className="nn-card nn-wizard__card"
        data-state={failed ? 'problem' : undefined}
        aria-labelledby="nn-wiz-h"
        aria-busy={running}
      >
        <h2 id="nn-wiz-h" className="nn-wizard__step">
          <span className="nn-kick" aria-hidden="true">
            ◆
          </span>
          {w.steps[step]?.name}
        </h2>
        <p className="nn-dim">{w.steps[step]?.line}</p>
        <p className="nn-wizard__line" data-big={done ? 'true' : undefined} role="status">
          {failed ? (
            <span className="nn-bad" aria-hidden="true">
              ✕{' '}
            </span>
          ) : null}
          {done ? (
            <span className="nn-ok" aria-hidden="true">
              ✓{' '}
            </span>
          ) : null}
          {st.line}
        </p>

        {free && step === 0 ? (
          <fieldset className="nn-fieldset">
            <legend className="nn-sr">{ww.system}</legend>
            <div className="nn-radios">
              {w.systems.map((s) => (
                <label key={s.id} className="nn-radio">
                  <input
                    type="radio"
                    name="nn-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />
                  <span className="nn-radio__t">
                    <strong>{s.label}</strong>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {free && step === 1 ? (
          <fieldset className="nn-fieldset">
            <legend className="nn-sr">{ww.how}</legend>
            <div className="nn-radios">
              {w.methods.map((m) => (
                <label key={m.id} className="nn-radio">
                  <input
                    type="radio"
                    name="nn-how"
                    checked={how === m.id}
                    onChange={() => setHow(m.id)}
                  />
                  <span className="nn-radio__t">
                    <strong>{m.label}</strong>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {(free && step === 2) || (!free && step >= 2 && step <= 3) ? (
          <>
            {showProgress ? null : <p className="nn-dim">{ww.nothingChanged}</p>}
            <Command p={p} system={system ?? 'linux'} />
            <p className="nn-dim">
              {ww.oneTimeCode}: <code className="nn-code">{w.oneTimeCode}</code>
            </p>
            <p className="nn-faint">{w.codeLine}</p>
          </>
        ) : null}
        {showProgress ? (
          <ol className="nn-progress" aria-label={ww.live}>
            {st.progress.map((q) => (
              <li key={q.name} data-s={q.status}>
                <span
                  className="nn-progress__g"
                  data-glow={q.status === 'active' && running ? 'true' : undefined}
                  aria-hidden="true"
                >
                  {q.status === 'done'
                    ? '✓'
                    : q.status === 'failed'
                      ? '✕'
                      : q.status === 'active'
                        ? '●'
                        : '○'}
                </span>
                {q.name}
              </li>
            ))}
          </ol>
        ) : null}

        <div className="nn-wizard__foot">
          {step > 0 && !done ? (
            <Btn
              disabled={running}
              onClick={() => (free ? set({ step: step - 1 }) : undefined)}
            >
              {ui.actions.back}
            </Btn>
          ) : null}
          {st.stop && !retry ? <Btn>{st.stop}</Btn> : null}
          {done ? (
            <Link className="nn-btn nn-btn--primary" to={p.href('machines')}>
              {st.primary}
            </Link>
          ) : running ? (
            <button
              type="button"
              className="nn-btn nn-btn--primary"
              disabled
              aria-busy="true"
            >
              <span className="nn-busy" data-glow="true" aria-hidden="true">
                ●
              </span>{' '}
              {st.primary}
            </button>
          ) : failed ? (
            <Btn kind="primary" onClick={() => set({ step: 2, retry: true })}>
              {st.primary}
            </Btn>
          ) : (
            <Btn
              kind="primary"
              disabled={needsPick}
              onClick={() => set({ step: Math.min(2, step + 1) })}
            >
              {retry ? ui.actions.next : st.primary}
            </Btn>
          )}
        </div>
      </section>
      <nav className="nn-wizard__states" aria-label={ww.stateLabel}>
        <span className="nn-faint">{ww.stateLabel}</span>
        <ul>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                to={p.wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
