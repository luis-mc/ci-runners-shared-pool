// LOOK122: small shared bits of the redesigned pages: the way back (breadcrumb and back link), a busy line, a stepper.
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BannerSlot,
  Button,
  Message,
  NeedsYou,
  OpenRow,
  Status,
  type StatusKind,
} from '@crsp/ui';
import { startService, type Store } from './store';

/** Where you are: the page's parent as a link, then this page; and one back link. Every sub-page has one. */
export function Crumbs({
  trail,
  here,
}: {
  trail: readonly { to: string; label: string }[];
  here: string;
}) {
  const last = trail[trail.length - 1];
  return (
    <nav aria-label="Where you are" className="p-crumbs">
      {trail.map((t) => (
        <span key={t.to}>
          <Link className="ds-link" to={t.to}>
            {t.label}
          </Link>{' '}
          ›{' '}
        </span>
      ))}
      <span aria-current="page">{here}</span>
      {last ? (
        <>
          {' '}
          <span aria-hidden="true">·</span>{' '}
          <Link className="ds-link" to={last.to}>
            ← Back to {last.label}
          </Link>
        </>
      ) : null}
    </nav>
  );
}

/** A line with a state word and the rest of the sentence. */
export function Line({
  kind,
  word,
  children,
}: {
  kind: StatusKind;
  word: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Status kind={kind} word={word} /> {children}
    </li>
  );
}

/** The small bar of one task in progress: a line of text and a filled bar by percent. */
export function Bar({ pct, label }: { pct: number; label: string }) {
  return <progress className="p-bar" max={100} value={pct} aria-label={label} />;
}

export { Button };

export interface RowItem {
  key: string;
  title: string;
  /** The value or the one-line summary, on its own line under the title. */
  line: string;
  aside?: string;
  to: string;
}

/** The one list of rows that open a page: More analytics, Settings groups, Advanced, More setup. Title above, value under it. */
export function RowList({ items }: { items: readonly RowItem[] }) {
  const nav = useNavigate();
  return (
    <div className="ds-stack p-rowlist" data-gap="tight">
      {items.map((i) => (
        <OpenRow
          key={i.key}
          title={i.title}
          line={i.line}
          aside={i.aside ?? 'Open'}
          onOpen={() => void nav(i.to)}
        />
      ))}
    </div>
  );
}

export const BAR_COUNT = 32;

/** Resample to exactly `n` values: average when there are more, repeat the nearest when there are fewer. */
export function resample(v: readonly number[], n: number): number[] {
  if (v.length === 0) return Array.from({ length: n }, () => 0);
  return Array.from({ length: n }, (_, i) => {
    const a = (i * v.length) / n;
    const b = ((i + 1) * v.length) / n;
    const from = Math.floor(a);
    const to = Math.max(from + 1, Math.ceil(b));
    const part = v.slice(from, Math.min(to, v.length));
    return part.reduce((x, y) => x + y, 0) / Math.max(1, part.length);
  });
}

/** A trend as exactly BAR_COUNT bars that fill the full width of their row at a fixed height, at every range. */
export function TrendBars({
  label,
  values,
  tone = 'ok',
  unit = 'seconds',
}: {
  label: string;
  values: readonly number[];
  tone?: 'ok' | 'needs';
  unit?: string;
}) {
  const bars = resample(values, BAR_COUNT);
  const lo = Math.min(...bars);
  const hi = Math.max(...bars);
  return (
    <span
      className="p-bars"
      role="img"
      aria-label={`${label}: from ${Math.round(values[0] ?? 0)} to ${Math.round(values[values.length - 1] ?? 0)} ${unit}`}
      data-tone={tone}
    >
      {bars.map((b, i) => (
        <span
          key={i}
          className="p-bars__bar"
          style={{ blockSize: `${hi > lo ? 20 + ((b - lo) / (hi - lo)) * 80 : 60}%` }}
        />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// LOOK141: the header part. The console's frame shows three things the prototype dropped: how many things need you,
// the banner when a runner service did not start (with a Start button), and one update line that opens Updates.

/** "Needs you n" after the live mark; it opens Doctor, where each item has its fix. Nothing shows at zero. */
export function HeaderNeeds({ count }: { count: number }) {
  if (count === 0) return null;
  const items = Array.from({ length: count }, (_, i) => ({
    id: String(i),
    tone: 'needs-you' as const,
    text: '',
  }));
  return <NeedsYou items={items} variant="count" to="/doctor" />;
}

/** The one update line of the frame: the version that is ready and when it goes in; the link opens Updates. */
export function HeaderUpdate({ ready }: { ready: boolean }) {
  return (
    <span>
      {ready ? (
        <>
          v0.1.29 is ready, installs tonight 02:00.{' '}
          <Link className="ds-link" to="/settings/updates">
            Updates
          </Link>
        </>
      ) : (
        <>
          v0.1.28, up to date.{' '}
          <Link className="ds-link" to="/settings/updates">
            Updates
          </Link>
        </>
      )}
    </span>
  );
}

/** The app-wide banner slot: the Windows runner service did not start, with Start. Empty when it runs. */
export function ServiceBanner({ service }: { service: Store['service'] }) {
  return (
    <BannerSlot>
      {service === 'up' ? null : (
        <Message
          tone="problem"
          action={
            <Button
              kind="primary"
              busy={service === 'starting'}
              busyLabel="Starting"
              onPress={startService}
            >
              Start it
            </Button>
          }
        >
          The runner service did not start on Windows build box. Its 3 runners take no
          jobs until it runs.
        </Message>
      )}
    </BannerSlot>
  );
}
