// CRSP511: the Bulletin Overview body, in the approved prototype's arrangement: Needs you and Doctor side by side,
// the six tiles, Where the jobs are, Best next change with Next to start, Routing labels, the machines three to a row
// and Jobs over time. The page draws what the console hands it (`data.view`); while it is not there the console's own
// page is shown.
import { Link } from 'react-router-dom';
import { useKeyHints, type KeyHint } from '../../../components/KeyHints';
import { Page, PageHeader } from '../../../components/layout';
import type { OverviewAlert, OverviewTemplateProps, OverviewTone } from '../../registry';
import { BulletinBoard } from './Board';
import { BulletinTimeline } from './Timeline';
import { Box, LinkButton, Meter16, Tag } from './parts';
import { GLYPH, OVERVIEW_WORDS as W } from './words';

const SEVERITY_TONE = { problem: 'problem', 'needs-you': 'warn', note: 'info' } as const;
const LABELS_SHOWN = 5;
/** The board's lines take j and k (the console's ArrowNavigation), so the key strip names them (UX-57). */
const MOVE_KEYS: readonly KeyHint[] = [{ keys: 'j / k', does: 'Move' }];
const NO_KEYS: readonly KeyHint[] = [];

function AlertList({
  items,
  kind,
}: {
  items: readonly OverviewAlert[];
  kind: 'needs' | 'doctor';
}) {
  return (
    <ul className="bov-bulletin">
      {items.map((a, i) => (
        <li key={a.id}>
          {kind === 'needs' ? (
            <>
              <span className="bov-bulletin__no" aria-hidden="true">
                [{i + 1}]
              </span>
              <span>
                <Tag tone="warn">{W.needsYou}</Tag> {a.text}
              </span>
              <LinkButton to={a.to} kind="hot">
                {a.action}
              </LinkButton>
            </>
          ) : (
            <>
              <Tag tone={SEVERITY_TONE[a.severity]}>{W.severity[a.severity]}</Tag>
              <span>
                <strong>{a.title}</strong> {a.text}
              </span>
              <LinkButton to={a.to} arrow={false}>
                {a.action}
              </LinkButton>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

interface TileSpec {
  id: string;
  tone: OverviewTone | 'money';
  label: string;
  value: string;
  unit?: string;
  note?: string;
  link: { label: string; to: string };
}

function Tiles({ tiles }: { tiles: readonly TileSpec[] }) {
  return (
    <dl className="bov-tiles" data-big="true">
      {tiles.map((t) => (
        <div key={t.id} data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="bov-tiles__value">
            <strong>{t.value}</strong>
            {t.unit ? <span> {t.unit}</span> : null}
          </dd>
          <dd className="bov-tiles__bar" aria-hidden="true">
            ░▒▓
          </dd>
          {t.note ? <dd className="bov-tiles__note">{t.note}</dd> : null}
          <dd>
            <LinkButton to={t.link.to}>{t.link.label}</LinkButton>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function BulletinOverview({
  title,
  lead,
  data,
  slots,
  children,
}: OverviewTemplateProps) {
  const v = data?.view;
  useKeyHints(
    (v?.needsYou?.length ?? 0) + (v?.findings?.length ?? 0) > 0 ? MOVE_KEYS : NO_KEYS,
  );
  if (!data || !v) return <>{children}</>;
  const labels = v.labels ?? [];
  const tiles = v.counts
    ? ([
        {
          id: 'running',
          tone: 'ok',
          label: 'Running',
          value: String(v.counts.running),
          link: { label: W.tiles.running, to: '/pool/timeline?show=jobs' },
        },
        {
          id: 'starting',
          tone: 'info',
          label: 'Starting',
          value: String(v.counts.starting),
          link: { label: W.tiles.starting, to: '/pool/timeline?show=jobs' },
        },
        {
          id: 'queued',
          tone: 'warn',
          label: 'Queued',
          value: String(v.counts.queued),
          link: { label: W.tiles.queued, to: '/pool/board?show=jobs' },
        },
        {
          id: 'no-runner',
          tone: 'problem',
          label: 'No runner fits',
          value: String(v.counts.noRunner),
          link: { label: W.tiles.noRunner, to: '/pool/board?show=jobs' },
        },
      ] satisfies TileSpec[])
    : [];
  const savings = v.savings
    ? ([
        {
          id: 'minutes',
          tone: 'time',
          label: W.minutesSaved,
          value: v.savings.minutes,
          unit: W.minutesUnit,
          link: { label: W.tiles.savings, to: '/analytics/savings' },
        },
        {
          id: 'money',
          tone: 'money',
          label: W.moneySaved,
          value: v.savings.money,
          unit: W.estimate,
          ...(v.savings.copiedOn ? { note: W.ratesCopied(v.savings.copiedOn) } : {}),
          link: { label: W.tiles.savings, to: '/analytics/savings' },
        },
      ] satisfies TileSpec[])
    : [];
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      <div className="bov">
        {slots.notices}
        <div className="bov-grid bov-grid--top">
          <Box
            id="bov-needs"
            title={W.needsYou}
            count={v.needsYou?.length ?? 0}
            tone="yellow"
          >
            {v.needsYou && v.needsYou.length > 0 ? (
              <AlertList items={v.needsYou} kind="needs" />
            ) : (
              <p>{W.nothingNeedsYou}</p>
            )}
          </Box>
          <Box
            id="bov-doctor"
            title={W.doctor}
            count={v.findings?.length ?? 0}
            tone="red"
          >
            {v.findings && v.findings.length > 0 ? (
              <AlertList items={v.findings} kind="doctor" />
            ) : (
              <p>{W.nothingWrong}</p>
            )}
          </Box>
        </div>
        <div className="bov-tilerow">
          <Tiles tiles={tiles} />
          <Tiles tiles={savings} />
        </div>
        {slots.alert}
        {v.board ? <BulletinBoard board={v.board} /> : null}
        <div className="bov-grid">
          {v.bestNext ? (
            <Box
              id="bov-best"
              title={W.bestNextTitle}
              count={v.bestNext.count}
              tone="green"
            >
              <p className="bov-best">{v.bestNext.line}</p>
              <p>{v.bestNext.saves}</p>
              <p>
                <LinkButton to={v.bestNext.to} kind="primary">
                  {W.bestNextLink}
                </LinkButton>
              </p>
            </Box>
          ) : null}
          <Box
            id="bov-next"
            title={W.nextTitle}
            count={data.queuedCount}
            tone="yellow"
            cli={W.nextToStartCli}
          >
            {!v.nextRows || v.nextRows.length === 0 ? (
              <p>{W.noJobWaiting}</p>
            ) : (
              <ul className="bov-list">
                {v.nextRows.map((r) => (
                  <li key={r.id}>
                    <code>{r.job}</code>
                    <Tag tone={r.tone}>{r.status}</Tag>
                    <span className="bov-dim">{r.when}</span>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <LinkButton to="/pool/board?show=jobs">
                {W.planLink(data.queuedCount)}
              </LinkButton>
            </p>
          </Box>
          <Box id="bov-routing" title={W.routingTitle} tone="cyan">
            {labels.length === 0 ? (
              <p>{W.noLabels}</p>
            ) : (
              <ul className="bov-labels">
                {labels.slice(0, LABELS_SHOWN).map((l) => (
                  <li key={l}>
                    <code>{l}</code>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <LinkButton to="/pool">{W.labelsLink(labels.length)}</LinkButton>
            </p>
          </Box>
        </div>
        {v.machineCards ? (
          <Box
            id="bov-machines"
            title={W.machines}
            count={v.machineCards.length}
            tone="cyan"
            cli={W.machineListCli}
            wide
          >
            {v.machineCards.length === 0 ? (
              <p>
                {W.noMachine}{' '}
                <Link className="bov-btn bov-btn--quiet" to="/setup/pool/machines/add">
                  {W.addMachine}
                </Link>
              </p>
            ) : (
              <ul className="bov-cards">
                {v.machineCards.map((c) => (
                  <li key={c.id} data-tone={c.tone}>
                    <h3>
                      <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.title}
                    </h3>
                    {c.status ? (
                      <p>
                        <Tag tone={c.tone}>{c.status}</Tag>
                      </p>
                    ) : null}
                    <Meter16
                      label="CPU"
                      m={c.cpu}
                      over={c.over ? W.overBudget : undefined}
                    />
                    <Meter16 label="Memory" m={c.memory} />
                    <p className="bov-dim">{c.running}</p>
                    <p>
                      <LinkButton to={c.to}>{W.openInMachines}</LinkButton>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Box>
        ) : null}
        {v.timeline ? <BulletinTimeline t={v.timeline} /> : null}
      </div>
    </Page>
  );
}
