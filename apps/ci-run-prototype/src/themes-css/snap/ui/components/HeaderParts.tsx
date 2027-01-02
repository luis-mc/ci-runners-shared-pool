// Component 120: the three header parts of the frame (LOOK149, prototype `ui6.tsx`): how many things need you,
// the one update line that opens Updates, and the banner when a runner service did not start. Data in; the page owns
// the route and the Start action.
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { BannerSlot, Message } from './Message';
import { NeedsYou, type NeedsYouItem } from './NeedsYou';

/** `Needs you n` after the live mark; it opens Doctor, where each item has its fix. Nothing shows at zero. */
export function HeaderNeedsCount({
  count,
  to = '/doctor',
}: {
  count: number;
  /** Where the count opens. */
  to?: string | undefined;
}) {
  if (count <= 0) return null;
  const items: NeedsYouItem[] = Array.from({ length: count }, (_, i) => ({
    id: String(i),
    tone: 'needs-you' as const,
    text: '',
  }));
  return <NeedsYou items={items} variant="count" to={to} />;
}

/** The one update line of the frame: the version that is ready and when it goes in, or that it is up to date. */
export function HeaderUpdate({
  ready,
  version,
  installs,
  to = '/settings/updates',
}: {
  /** An update waits; `version` is then the new one, else the one that runs. */
  ready: boolean;
  version: string;
  /** When the ready update goes in: `tonight 02:00`. */
  installs?: string | undefined;
  to?: string | undefined;
}) {
  return (
    <span className="ds-header-update">
      {ready
        ? `${version} is ready${installs ? `, installs ${installs}` : ''}. `
        : `${version}, up to date. `}
      <Link className="ds-link" to={to}>
        Updates
      </Link>
    </span>
  );
}

/** The app-wide banner slot: a runner service did not start, with Start. Empty when it runs. */
export function ServiceBanner({
  service,
  machine,
  runners,
  onStart,
}: {
  service: 'down' | 'starting' | 'up';
  /** The machine that carries the service: `Windows build box`. */
  machine: string;
  /** How many runners take no jobs until it runs. */
  runners: number;
  onStart: () => void;
}) {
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
              onPress={onStart}
            >
              Start it
            </Button>
          }
        >
          The runner service did not start on {machine}. Its {runners}{' '}
          {runners === 1 ? 'runner takes' : 'runners take'} no jobs until it runs.
        </Message>
      )}
    </BannerSlot>
  );
}
