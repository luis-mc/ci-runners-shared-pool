// LOOK122: small shared bits of the redesigned pages: the way back (one back link), a busy line, a stepper.
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BannerSlot,
  Button,
  Message,
  NeedsYou,
  OpenRow,
  Progress,
  Status,
  type StatusKind,
} from '@crsp/ui';
import { startService } from './store';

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

/** The small bar of one task in progress: the shared Progress part (LOOK211). */
export function Bar({ pct, label }: { pct: number; label: string }) {
  return <Progress label={label} value={pct} max={100} />;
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

// LOOK211: TrendBars is the shared part in packages/ui. Re-export for one wave.
export { TrendBars } from '@crsp/ui';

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
export function ServiceBanner({ service }: { service: 'down' | 'starting' | 'up' }) {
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
