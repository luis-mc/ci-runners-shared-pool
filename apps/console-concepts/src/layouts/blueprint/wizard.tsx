// Blueprint: Add a machine as an assembly sequence. A step line, the step's body, the join detail at the right and an
// action row. All four states of the data: first-run, running, done, failed. Setup shows no jobs and no map.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { WizardProgress } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { Detail } from './parts.tsx';

const PROGRESS_GLYPH: Record<WizardProgress['status'], string> = {
  done: '✓',
  active: '▶',
  later: '○',
  failed: '✕',
};

const circled = (n: number): string => String.fromCodePoint(0x245f + n);

export function AddMachine(p: LayoutProps) {
  const { data, ui, wizardState, wizardHref, href } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const words = ui.wizardWords;
  const go = useNavigate();
  const [system, setSystem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const total = w.steps.length;
  const failed = st.id === 'failed';
  const finished = st.id === 'done';
  const running = st.id === 'running';
  const first = st.id === 'first-run';
  const chosen = system ?? 'linux';
  const command =
    w.joinCommand[
      (chosen === 'windows' || chosen === 'macos' ? chosen : 'linux') as 'linux'
    ];

  const copy = () => {
    try {
      void navigator.clipboard?.writeText(command);
    } catch {
      // The command stays on the page to copy by hand.
    }
    setCopied(true);
  };

  return (
    <div className="bp-wiz" data-state={st.id}>
      <nav className="bp-wiz__states" aria-label={words.stateLabel}>
        <ul>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                className="bp-chip"
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <ol className="bp-steps" aria-label={words.steps}>
        {w.steps.map((s, i) => {
          const done = i < st.current || (finished && i === st.current);
          const current = i === st.current;
          const later = i > st.current;
          const mark = failed && current ? '✕' : done ? '✓' : circled(i + 1);
          const inner = (
            <>
              <span className="bp-step__c" aria-hidden="true">
                {mark}
              </span>
              <span className="bp-step__n">{s.name}</span>
            </>
          );
          return (
            <li
              key={s.id}
              className="bp-step"
              data-done={done ? 'true' : undefined}
              data-current={current ? 'true' : undefined}
              data-later={later ? 'true' : undefined}
              data-failed={failed && current ? 'true' : undefined}
            >
              {done && !current ? (
                <Link to={wizardHref('first-run')} className="bp-step__l">
                  {inner}
                </Link>
              ) : later ? (
                <span className="bp-step__l" aria-disabled="true">
                  {inner}
                </span>
              ) : (
                <span className="bp-step__l" aria-current="step">
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="bp-steps__phone" aria-hidden="true">
        {st.current + 1} / {total} {w.steps[st.current]?.name}
      </p>

      <div className="bp-wiz__cols">
        <div className="bp-wiz__body">
          <p
            className="bp-wiz__line"
            data-result={finished ? 'ok' : failed ? 'problem' : undefined}
            role={finished || failed ? 'status' : undefined}
          >
            {finished ? <span aria-hidden="true">✓ </span> : null}
            {failed ? <span aria-hidden="true">✕ </span> : null}
            {st.line}
          </p>

          {first ? (
            <fieldset className="bp-sysrows">
              <legend>{words.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="bp-opt bp-opt--big">
                  <input
                    type="radio"
                    name="bp-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
          ) : null}

          {running || failed ? (
            <div className="bp-joincmd">
              <p className="bp-dimtext">{words.command}</p>
              <div className="bp-cmdbox">
                <code className={failed ? 'bp-struck' : undefined}>
                  <span aria-hidden="true">❯ </span>
                  {command}
                </code>
                <button
                  type="button"
                  className="bp-btn"
                  onClick={copy}
                  aria-live="polite"
                >
                  {ui.actions.copy}
                  {copied ? <span aria-hidden="true"> ✓</span> : null}
                </button>
              </div>
              <p className="bp-dimtext">
                {words.oneTimeCode}:{' '}
                <code className={failed ? 'bp-struck' : undefined}>{w.oneTimeCode}</code>
              </p>
              <p className="bp-text">{w.codeLine}</p>
            </div>
          ) : null}

          <div className="bp-actions">
            {st.stop ? (
              <button type="button" className="bp-btn bp-btn--danger">
                {st.stop}
              </button>
            ) : null}
            {first ? (
              <button
                type="button"
                className="bp-btn bp-btn--primary"
                disabled={system === null}
                aria-disabled={system === null}
                onClick={() => go(wizardHref('running'))}
              >
                {st.primary}
              </button>
            ) : running ? (
              <button
                type="button"
                className="bp-btn bp-btn--primary"
                disabled
                aria-busy="true"
              >
                {st.primary}
                <span className="bp-caret" aria-hidden="true">
                  ▌
                </span>
              </button>
            ) : finished ? (
              <Link className="bp-btn bp-btn--primary" to={href('machines')}>
                {st.primary}
              </Link>
            ) : (
              <Link className="bp-btn bp-btn--primary" to={wizardHref('running')}>
                {st.primary}
              </Link>
            )}
          </div>
        </div>

        <aside className="bp-wiz__join">
          <Detail id="bp-join" title={words.live} cliLabel={ui.shell.cli}>
            <ol className="bp-seq">
              {st.progress.map((q) => (
                <li key={q.name} data-status={q.status}>
                  <span className="bp-seq__g" aria-hidden="true">
                    {PROGRESS_GLYPH[q.status]}
                  </span>
                  <span>
                    {q.name}
                    <span className="bp-sr"> {ui.blueprint.progress[q.status]}</span>
                    {q.status === 'active' ? (
                      <span className="bp-caret" aria-hidden="true">
                        ▌
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </Detail>
        </aside>
      </div>
    </div>
  );
}
