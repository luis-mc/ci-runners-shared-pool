// LOOK99: the Pixel Overview body, in the approved prototype's arrangement: Needs you, the six score tiles, the
// Machines yard, Where the jobs are, Next to start beside Best next change, Routing labels and Jobs over time. The page
// draws what the console hands it (`data.view`, the same view Bulletin reads); while it is not there the console's own
// page is shown. Shared parts (the timer alert, the notices) come as slots.
import { Page } from '../../../components/layout';
import type {
  OverviewCardData,
  OverviewTemplateProps,
  ScreenMachine,
} from '../../registry';
import { OVERVIEW_WORDS as W } from '../../bulletin/overview/words';
import { PixelBoard } from './Board';
import { PixelTimeline } from './Timeline';
import {
  BlockMeter,
  Bot,
  PixelText,
  Panel,
  PlateLink,
  ScoreTile,
  Sprite,
  StateCell,
  TextLink,
  tileRole,
  toneLook,
  type Look,
} from './parts';

/** The bays of a machine: a bot per held slot, an empty bay per free one, all off while it is offline. */
function Bays({
  name,
  used,
  total,
  look,
  off,
}: {
  name: string;
  used: number;
  total: number;
  look: Look;
  off: boolean;
}) {
  return (
    <span className="px-bays" role="group" aria-label={`${name}: ${used} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="px-bay" data-role={!off && i < used ? look.role : 'off'}>
          {off ? (
            <Sprite name="machine-off" size={3} />
          ) : i < used ? (
            <Bot pose="work" size={3} />
          ) : (
            <Sprite name="slot-free" size={3} />
          )}
        </span>
      ))}
    </span>
  );
}

function YardRow({
  card,
  machine,
}: {
  card: OverviewCardData;
  machine: ScreenMachine | undefined;
}) {
  const look: Look = card.over
    ? { pose: 'problem', glyph: '✗', role: 'problem' }
    : toneLook(card.tone);
  const off = card.tone === 'off';
  return (
    <li className="px-yard__row" data-role={look.role}>
      <span className="px-yard__sprite">
        <Sprite name={off ? 'machine-off' : 'machine'} size={4} />
      </span>
      <span className="px-yard__name">
        <strong>{card.title}</strong>
      </span>
      <span className="px-yard__state">
        {card.status ? (
          <StateCell look={look} word={card.status} tint={card.over} />
        ) : null}
      </span>
      <span className="px-yard__meters">
        <BlockMeter
          label="CPU"
          text={card.cpu.text}
          percent={card.cpu.percent}
          budget={machine?.settings.budget_cpu_pct}
          over={card.over}
        />
        <BlockMeter
          label="Memory"
          text={card.memory.text}
          percent={card.memory.percent}
          budget={machine?.settings.budget_memory_pct}
        />
      </span>
      {machine ? (
        <Bays
          name={card.title}
          used={machine.slots_used}
          total={machine.settings.job_slots}
          look={look}
          off={off}
        />
      ) : null}
      {card.over ? (
        <span className="px-yard__why" data-role={look.role}>
          <span aria-hidden="true">{look.glyph} </span>
          {W.overBudget}
        </span>
      ) : null}
      <span className="px-yard__link">
        <TextLink to={card.to}>{W.openInMachines}</TextLink>
      </span>
    </li>
  );
}

export function PixelOverview({
  title,
  lead,
  data,
  slots,
  children,
}: OverviewTemplateProps) {
  const v = data?.view;
  if (!data || !v) return <>{children}</>;
  const needs = v.needsYou ?? [];
  const labels = v.labels ?? [];
  const byId = new Map(data.machines.map((m) => [m.id, m]));
  const tiles = [
    v.counts
      ? [
          [
            'running',
            'ok',
            'Running',
            v.counts.running,
            W.tiles.running,
            '/pool/timeline?show=jobs',
          ],
          [
            'starting',
            'info',
            'Starting',
            v.counts.starting,
            W.tiles.starting,
            '/pool/timeline?show=jobs',
          ],
          [
            'queued',
            'warn',
            'Queued',
            v.counts.queued,
            W.tiles.queued,
            '/pool/board?show=jobs',
          ],
          [
            'no-runner',
            'problem',
            'No runner fits',
            v.counts.noRunner,
            W.tiles.noRunner,
            '/pool/board?show=jobs',
          ],
        ].map(([id, tone, label, n, link, to]) => (
          <ScoreTile
            key={id as string}
            label={label as string}
            value={String(n)}
            role={tileRole(tone as string)}
            link={{ label: link as string, to: to as string }}
          />
        ))
      : null,
    v.savings ? (
      <>
        <ScoreTile
          key="minutes"
          label={W.minutesSaved}
          value={v.savings.minutes}
          unit={W.minutesUnit}
          role={tileRole('time')}
          link={{ label: W.tiles.savings, to: '/analytics/savings' }}
        />
        <ScoreTile
          key="money"
          label={W.moneySaved}
          value={v.savings.money}
          unit={W.estimate}
          note={v.savings.copiedOn ? W.ratesCopied(v.savings.copiedOn) : undefined}
          role={tileRole('money')}
          link={{ label: W.tiles.savings, to: '/analytics/savings' }}
        />
      </>
    ) : null,
  ];
  return (
    <Page>
      <header className="px-pagehead">
        <h1 className="px-title">
          <PixelText text={title} scale={4} />
        </h1>
        <p className="px-lead">{lead}</p>
      </header>
      <div className="px-ov">
        {slots.notices}
        <Panel
          id="px-needs"
          title={W.needsYou}
          count={needs.length}
          edge={needs.length > 0 ? 'waiting' : undefined}
          lead={<Bot pose={needs.length > 0 ? 'problem' : 'done'} size={4} />}
        >
          {needs.length === 0 ? (
            <p className="px-empty">{W.nothingNeedsYou}</p>
          ) : (
            <ul className="px-needs">
              {needs.map((n) => (
                <li key={n.id}>
                  <span>{n.text}</span>
                  <PlateLink small to={n.to}>
                    {n.action}
                  </PlateLink>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="px-scores">{tiles}</div>
        {slots.alert}
        {v.machineCards ? (
          <Panel
            id="px-machines"
            title={W.machines}
            count={v.machineCards.length}
            cli={W.machineListCli}
          >
            {v.machineCards.length === 0 ? (
              <p className="px-empty">
                <Bot pose="idle" size={4} /> {W.noMachine}{' '}
                <TextLink to="/setup/pool/machines/add">{W.addMachine}</TextLink>
              </p>
            ) : (
              <ul className="px-yard">
                {v.machineCards.map((c) => (
                  <YardRow key={c.id} card={c} machine={byId.get(c.id)} />
                ))}
              </ul>
            )}
          </Panel>
        ) : null}
        {v.board ? <PixelBoard board={v.board} /> : null}
        <div className="px-pair">
          <Panel
            id="px-next"
            title={W.nextTitle}
            count={data.queuedCount}
            cli={W.nextToStartCli}
            className="px-pair__a"
          >
            {!v.nextRows || v.nextRows.length === 0 ? (
              <p className="px-empty">{W.noJobWaiting}</p>
            ) : (
              <ol className="px-next">
                {v.nextRows.map((r, i) => (
                  <li key={r.id}>
                    <span className="px-next__place">
                      <Sprite name="crate" size={3} />
                      <PixelText text={String(i + 1)} scale={2} />
                    </span>
                    <code>{r.job}</code>
                    <StateCell look={toneLook(r.tone)} word={r.status} chip />
                    <span className="px-muted">{r.when}</span>
                  </li>
                ))}
              </ol>
            )}
            <p>
              <TextLink to="/pool/board?show=jobs">
                {W.planLink(data.queuedCount)}
              </TextLink>
            </p>
          </Panel>
          {v.bestNext ? (
            <Panel
              id="px-best"
              title={W.bestNextTitle}
              count={v.bestNext.count}
              className="px-pair__b"
            >
              <p className="px-big">{v.bestNext.line}</p>
              <p className="px-ok">{v.bestNext.saves}</p>
              <p>
                <TextLink to={v.bestNext.to}>{W.bestNextLink}</TextLink>
              </p>
            </Panel>
          ) : null}
        </div>
        <Panel id="px-routing" title={W.routingTitle}>
          {labels.length === 0 ? (
            <p className="px-empty">{W.noLabels}</p>
          ) : (
            <ul className="px-labels">
              {labels.map((l) => (
                <li key={l}>
                  <Sprite name="tag" size={2} />
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <TextLink to="/pool">{W.labelsLink(labels.length)}</TextLink>
          </p>
        </Panel>
        {v.timeline ? <PixelTimeline t={v.timeline} /> : null}
      </div>
    </Page>
  );
}
