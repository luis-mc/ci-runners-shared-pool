// The before and after picture of the home page. Words live in src/site/homeD.ts, styles in home-d.css.
import { homeD as t } from '../site/homeD.ts';
import './home-d.css';

/** One runner per repository against one pool: the before and after picture. */
export function PoolPicture() {
  return (
    <div className="c06d-in">
      <h2 id="d-h-problem">{t.problem.title}</h2>
      <p className="c06d-line">{t.problem.line}</p>
      <div className="c06d-ba">
        <div className="c06d-side" data-side="before">
          <p className="c06d-label">
            <span aria-hidden="true">- </span>
            {t.problem.before}
          </p>
          <ul className="c06d-before">
            {t.problem.repos.map((r) => (
              <li key={r}>
                <span className="c06d-box">{r}</span>
                <span className="c06d-wire" aria-hidden="true" />
                <span className="c06d-stack">
                  {t.problem.beforeRunners.map((x) => (
                    <span className="c06d-box c06d-box--dim" key={x.name}>
                      <b>{x.name}</b> {x.on}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <p className="c06d-any">{t.problem.beforeSum}</p>
        </div>
        <div className="c06d-side" data-side="after">
          <p className="c06d-label">
            <span aria-hidden="true">+ </span>
            {t.problem.after}
          </p>
          <div className="c06d-after">
            <ul>
              {t.problem.repos.map((r) => (
                <li key={r}>
                  <span className="c06d-box">{r}</span>
                </li>
              ))}
            </ul>
            <span className="c06d-join" aria-hidden="true" />
            <div className="c06d-pool">
              <b className="c06d-pool__title">{t.problem.poolTitle}</b>
              <ul className="c06d-machines">
                {t.problem.machines.map((m) => (
                  <li key={m.name}>
                    <span className="c06d-machine">
                      <b>{m.name}</b> {m.system}
                    </span>
                    <span className="c06d-slots">
                      {Array.from({ length: m.slots }, (_, n) => (
                        <span className="c06d-slot" key={n}>
                          {t.problem.slot}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="c06d-legend">{t.problem.legend}</p>
            </div>
          </div>
          <p className="c06d-any">{t.problem.anyRepo}</p>
        </div>
      </div>
    </div>
  );
}
