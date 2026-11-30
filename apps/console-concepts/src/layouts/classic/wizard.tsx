// Setup > Machines > Add a machine: a wizard on its own page. The step row and the buttons follow the state; later
// steps cannot be pressed; a button that started work is disabled and says so.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SystemChoice, WizardProgress, WizardStateId } from '../../data.ts';
import { CopyButton, Pane } from './kit.tsx';
import type { Body } from './types.ts';

const STATE_IDS: readonly WizardStateId[] = ['first-run', 'running', 'done', 'failed'];

function Progress({ list }: { list: readonly WizardProgress[] }) {
  return (
    <ol className="cl-progress">
      {list.map((q) => {
        const g =
          q.status === 'done'
            ? '✓'
            : q.status === 'active'
              ? '▍'
              : q.status === 'failed'
                ? '✕'
                : '○';
        const role =
          q.status === 'done' ? 'ok' : q.status === 'failed' ? 'problem' : 'text-2';
        return (
          <li key={q.name} data-status={q.status}>
            <span
              className="cl-progress__g"
              data-role={role}
              aria-hidden="true"
              data-caret={q.status === 'active' ? 'true' : undefined}
            >
              {g}
            </span>
            <span>{q.name}</span>
          </li>
        );
      })}
    </ol>
  );
}

export const AddMachine: Body = (p) => {
  const { data, ui, href, wizardState, wizardHref, phone } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const words = ui.wizardWords;
  const [system, setSystem] = useState<SystemChoice | null>(null);
  const [how, setHow] = useState<string | null>(null);
  // Step 1 and 2 are the only ones the person walks by hand: first-run starts at step 1 (index 0) and Next walks on.
  const [manual, setManual] = useState(0);
  useEffect(() => setManual(0), [wizardState]);
  const cur = wizardState === 'first-run' ? manual : st.current;
  const failed = wizardState === 'failed';
  const running = wizardState === 'running';
  const done = wizardState === 'done';
  const [stepsOpen, setStepsOpen] = useState(false);
  const cmd = w.joinCommand[system ?? 'linux'];

  const stepEls = w.steps.map((s, i) => {
    const isDone = i < cur || done;
    const isCur = i === cur && !done;
    const isFailed = failed && i === cur;
    const mark = isFailed ? '✕' : isDone ? '✓' : String(i + 1);
    const role = isFailed ? 'problem' : isDone ? 'ok' : undefined;
    const body = (
      <>
        <span className="cl-step__n" data-role={role} aria-hidden="true">
          {mark}
        </span>{' '}
        {s.name}
      </>
    );
    if (isDone && i < w.steps.length - 1 && wizardState === 'first-run')
      return (
        <li key={s.id}>
          <button type="button" className="cl-step" onClick={() => setManual(i)}>
            {body}
          </button>
        </li>
      );
    return (
      <li key={s.id}>
        <span
          className="cl-step"
          aria-current={isCur ? 'step' : undefined}
          aria-disabled={!isDone && !isCur ? 'true' : undefined}
          data-state={isCur ? 'current' : isDone ? 'done' : 'later'}
        >
          {body}
        </span>
      </li>
    );
  });

  const stepLine = w.steps[cur]?.line ?? '';
  const systemBody = (
    <fieldset className="cl-radios cl-radios--cards">
      <legend>{words.system}</legend>
      {w.systems.map((s) => (
        <label key={s.id} className="cl-opt cl-opt--card" data-on={system === s.id}>
          <input
            type="radio"
            name="cl-system"
            checked={system === s.id}
            onChange={() => setSystem(s.id)}
          />
          <span>{s.label}</span>
        </label>
      ))}
    </fieldset>
  );
  const howBody = (
    <fieldset className="cl-radios">
      <legend>{words.how}</legend>
      {w.methods.map((m) => (
        <label key={m.id} className="cl-opt">
          <input
            type="radio"
            name="cl-how"
            checked={how === m.id}
            onChange={() => setHow(m.id)}
          />
          <span>{m.label}</span>
        </label>
      ))}
    </fieldset>
  );
  const command = (
    <div className="cl-cmdbox">
      <div className="cl-cmdbox__h">
        <span className="cl-dim">{words.command}</span>
        <CopyButton text={cmd} label={ui.actions.copy} />
      </div>
      <p className="cl-cmdbox__c">
        <span className="cl-prompt" aria-hidden="true">
          ❯
        </span>{' '}
        {cmd}
      </p>
    </div>
  );
  const code = (
    <p className="cl-dim cl-small">
      {words.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
    </p>
  );

  let body;
  if (done) {
    body = (
      <>
        <p className="cl-result">
          <span data-role="ok" aria-hidden="true">
            ✓
          </span>{' '}
          {st.line}
        </p>
        <Progress list={st.progress} />
      </>
    );
  } else if (wizardState === 'first-run') {
    body =
      cur === 0 ? (
        systemBody
      ) : cur === 1 ? (
        howBody
      ) : (
        <>
          {command}
          {code}
          <p className="cl-dim">{words.nothingChanged}</p>
        </>
      );
  } else {
    body = (
      <>
        <Progress list={st.progress} />
        {command}
        {code}
      </>
    );
  }

  const primary = (() => {
    if (done)
      return (
        <Link className="cl-btn cl-btn--primary" to={href('machines')}>
          {st.primary}
        </Link>
      );
    if (running)
      return (
        <button
          type="button"
          className="cl-btn cl-btn--primary"
          disabled
          aria-busy="true"
          aria-disabled="true"
        >
          {st.primary}{' '}
          <span className="cl-caret" aria-hidden="true">
            ▍
          </span>
        </button>
      );
    if (failed)
      return (
        <Link className="cl-btn cl-btn--primary" to={wizardHref('first-run')}>
          {st.primary}
        </Link>
      );
    const needs = cur === 0 ? system === null : cur === 1 ? how === null : false;
    return (
      <button
        type="button"
        className="cl-btn cl-btn--primary"
        disabled={needs}
        aria-disabled={needs ? 'true' : undefined}
        onClick={() => {
          if (cur < 2) setManual(cur + 1);
        }}
      >
        {cur >= 2 ? st.primary : ui.actions.next}
      </button>
    );
  })();
  const back =
    wizardState === 'first-run' ? (
      cur > 0 ? (
        <button type="button" className="cl-btn" onClick={() => setManual(cur - 1)}>
          {ui.actions.back}
        </button>
      ) : null
    ) : done ? null : (
      <button
        type="button"
        className="cl-btn"
        disabled={running}
        aria-disabled={running ? 'true' : undefined}
      >
        {ui.actions.back}
      </button>
    );

  return (
    <div className="cl-wizard">
      <div className="cl-wizard__tools">
        <Link className="cl-btn cl-btn--text" to={href('machines')}>
          <span aria-hidden="true">‹ </span>
          {ui.actions.back}
        </Link>
        <nav aria-label={words.stateLabel} className="cl-states">
          <ul>
            {STATE_IDS.map((k) => (
              <li key={k}>
                <Link
                  className="cl-tog"
                  to={wizardHref(k)}
                  aria-current={k === wizardState ? 'true' : undefined}
                >
                  {w.states[k].label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <nav aria-label={words.steps} className="cl-steps">
        {phone ? (
          <>
            <button
              type="button"
              className="cl-btn cl-btn--text"
              aria-expanded={stepsOpen}
              onClick={() => setStepsOpen(!stepsOpen)}
            >
              <span aria-hidden="true">{stepsOpen ? '▾ ' : '▸ '}</span>
              {Math.min(cur + 1, w.steps.length)} {ui.shell.of} {w.steps.length}{' '}
              {w.steps[cur]?.name}
            </button>
            {stepsOpen ? <ol>{stepEls}</ol> : null}
          </>
        ) : (
          <ol>{stepEls}</ol>
        )}
      </nav>
      <Pane
        title={
          done ? (w.steps[w.steps.length - 1]?.name ?? '') : (w.steps[cur]?.name ?? '')
        }
        tone={failed ? 'problem' : undefined}
        className="cl-wizard__pane"
      >
        <p className="cl-dim">{stepLine}</p>
        <p className={failed ? 'cl-line cl-line--bad' : 'cl-line'} aria-live="polite">
          {done ? null : st.line}
        </p>
        {body}
        <div className="cl-wizard__btns">
          {back}
          {st.stop && running ? (
            <button type="button" className="cl-btn">
              {st.stop}
            </button>
          ) : null}
          {primary}
        </div>
      </Pane>
    </div>
  );
};
