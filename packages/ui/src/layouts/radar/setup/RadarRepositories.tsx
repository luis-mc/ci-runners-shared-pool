// The Radar arrangement of Setup, Pool setup (CRSP508, D162: ported from the approved prototype, not redesigned): the
// four tiles, "Repository → Label → Runner" as one card for each repository, the three groups side by side, the
// action bar, then the App pane and the runs-on pane side by side. The groups, tiles and bars are the console's own
// parts, drawn by the console as slots; the route reads the repositories and the runners the console already has.
import { ActionBarSlotContext } from '../../../components/ActionBar';
import { Page, Section } from '../../../components/layout';
import { Disclosure } from '../../../components/Rows';
import type { RepositoriesTemplateProps } from '../../registry';
import { SETUP_WORDS as W } from './setupWords';

const runnersWord = (n: number) => `${n} ${n === 1 ? W.runner : W.runners}`;

export function RadarRepositories({ data, slots }: RepositoriesTemplateProps) {
  return (
    <Page>
      {slots.notices}
      {data ? (
        <>
          <div className="rdr-readout">{slots.health}</div>
          <Section title={W.route}>
            <ul className="rdr-route" aria-label={W.route}>
              {data.repositories.map((r) => (
                <li key={r.name} data-off={r.poolOn ? undefined : 'true'}>
                  <span className="rdr-route__repo">
                    <span aria-hidden="true">{r.poolOn ? '●' : '○'}</span> {r.name}
                  </span>
                  {r.labels.length === 0 ? (
                    <span className="rdr-dim">{W.noLabels}</span>
                  ) : (
                    <ul className="rdr-route__labels">
                      {r.labels.map((l) => {
                        const n = data.carriedBy[l] ?? 0;
                        const loose = data.runnersKnown && n === 0;
                        return (
                          <li key={l} data-tone={loose ? 'problem' : 'ok'}>
                            <span aria-hidden="true" className="rdr-wire">
                              {loose ? '──▷' : '──▶'}
                            </span>{' '}
                            <code>{l}</code>{' '}
                            <span aria-hidden="true" className="rdr-wire">
                              {loose ? '──╳' : '──▶'}
                            </span>{' '}
                            {loose ? (
                              <span>⊘ {W.looseLabel}</span>
                            ) : data.runnersKnown ? (
                              <span>{runnersWord(n)}</span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Section>
          {slots.listNotes}
          <div className="rdr-groups">
            {slots.needsYou}
            {slots.using}
            {slots.notUsing}
          </div>
          {/* The bar sits under the groups, as the prototype draws it, not docked in the frame's slot. */}
          <ActionBarSlotContext.Provider value={null}>
            {slots.actionBar}
          </ActionBarSlotContext.Provider>
        </>
      ) : null}
      {slots.githubApp || slots.runsOnPr ? (
        <div className="rdr-pair">
          {slots.githubApp}
          {slots.runsOnPr}
        </div>
      ) : null}
      {slots.more ? <Disclosure summary={W.more}>{slots.more}</Disclosure> : null}
    </Page>
  );
}
