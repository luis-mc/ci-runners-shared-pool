// Add a machine: a vertical step rail drawn with box-drawing glyphs, the four states from wizardState.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { SystemChoice, WizardProgress, WizardStateId } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import { Tag } from './parts.tsx';
import type { Tone } from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui' | 'go' | 'wizardState' | 'wizardHref'>;

const progressTone: Record<WizardProgress['status'], [Tone, string]> = {
  done: ['done', '●'],
  active: ['note', '◐'],
  later: ['quiet', '○'],
  failed: ['problem', '✕'],
};

export function AddMachine({ data, ui, go, wizardState, wizardHref }: P) {
  const w = data.wizard;
  const w2 = ui.wizardWords;
  const st = w.states[wizardState];
  const [system, setSystem] = useState<SystemChoice>('linux');
  const [how, setHow] = useState('copy');
  const [copied, setCopied] = useState(false);
  const running = st.id === 'running';
  const form = st.current <= 1 || st.current === 3;
  const stateTone: Record<WizardStateId, Tone> = {
    'first-run': 'quiet',
    running: 'note',
    done: 'done',
    failed: 'problem',
  };
  const onPrimary = () => {
    if (st.id === 'done') go('machines');
  };
  return (
    <div className="c10-wiz">
      <nav aria-label={w2.stateLabel} className="c10-seg">
        {(Object.keys(w.states) as WizardStateId[]).map((k) => (
          <Link
            key={k}
            to={wizardHref(k)}
            aria-current={k === wizardState ? 'true' : undefined}
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="c10-steps" className="c10-steps">
        <h2 id="c10-steps">{w2.steps}</h2>
        <ol>
          {w.steps.map((s, i) => {
            const status =
              i < st.current ? 'done' : i === st.current ? 'current' : 'later';
            const failed = st.id === 'failed' && i === st.current;
            const glyph = failed
              ? '✕'
              : status === 'done'
                ? '●'
                : status === 'current'
                  ? '◐'
                  : '○';
            return (
              <li
                key={s.id}
                data-status={failed ? 'failed' : status}
                aria-current={status === 'current' ? 'step' : undefined}
              >
                <span aria-hidden="true" className="c10-steps__glyph">
                  {glyph}
                </span>
                <span className="c10-steps__name">{s.name}</span>
                <span className="c10-muted">{s.line}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="c10-wiz__main" aria-labelledby="c10-live">
        <p className="c10-wiz__line">
          <Tag
            tone={stateTone[st.id]}
            glyph={
              st.id === 'done'
                ? '●'
                : st.id === 'failed'
                  ? '✕'
                  : st.id === 'running'
                    ? '◐'
                    : '○'
            }
          >
            {st.label}
          </Tag>{' '}
          {st.line}
        </p>

        {form ? (
          <div className="c10-wiz__form">
            <fieldset disabled={running}>
              <legend>{w2.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="c10-choice">
                  <input
                    type="radio"
                    name="c10-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset disabled={running}>
              <legend>{w2.how}</legend>
              {w.methods.map((m) => (
                <label key={m.id} className="c10-choice">
                  <input
                    type="radio"
                    name="c10-how"
                    checked={how === m.id}
                    onChange={() => setHow(m.id)}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
            <div className="c10-cmd">
              <h3>{w2.command}</h3>
              <pre>{w.joinCommand[system]}</pre>
              <div className="c10-row">
                <button
                  type="button"
                  className="c10-btn"
                  onClick={() => setCopied(true)}
                  aria-pressed={copied}
                >
                  {ui.actions.copy}
                </button>
                <p>
                  {w2.oneTimeCode}: <code className="c10-num">{w.oneTimeCode}</code>.{' '}
                  <span className="c10-muted">{w.codeLine}</span>
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <h2 id="c10-live">{w2.live}</h2>
        <ol className="c10-progress">
          {st.progress.map((p, i) => {
            const [tone, glyph] = progressTone[p.status];
            return (
              <li key={p.name} data-status={p.status}>
                <span aria-hidden="true" className="c10-tree__branch">
                  {i === st.progress.length - 1 ? '└─' : '├─'}
                </span>
                <Tag tone={tone} glyph={glyph}>
                  {p.name}
                </Tag>
              </li>
            );
          })}
        </ol>

        <div className="c10-wiz__act">
          <button
            type="button"
            className="c10-btn c10-btn--primary"
            disabled={running}
            aria-busy={running}
            onClick={onPrimary}
          >
            {running ? (
              <span aria-hidden="true" className="c10-spin">
                ◐{' '}
              </span>
            ) : null}
            {st.primary}
          </button>
          {st.stop ? (
            <button type="button" className="c10-btn">
              {st.stop}
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
