// The pool facts the machine pages, the live parts and the shell read (LOOK176: moved out of the old Overview).
import { ExternalButton, Message, TextLink } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';

type Machine = Schemas['Machine'];

export function machineStatus(m: Machine): {
  kind: 'ok' | 'waiting' | 'failed' | 'off';
  word: string;
} {
  if (m.recovery?.state === 'needs_recovery')
    return { kind: 'failed', word: 'needs recovery' };
  if (!m.online) return { kind: 'failed', word: 'offline' };
  if (m.state === 'draining') return { kind: 'waiting', word: 'finishing jobs' };
  if (m.state === 'drained') return { kind: 'off', word: 'paused' };
  if (m.state === 'removing') return { kind: 'waiting', word: 'removing' };
  return { kind: 'ok', word: 'online' };
}

/** The list says which machines exist; a live load event, when the stream has one, says how loaded they are now. */
export function withLiveLoad(m: Machine, live: Schemas['Overview'] | undefined): Machine {
  const l = live?.machines.find((x) => x.id === m.id);
  return l ? { ...m, ...(l.load ? { load: l.load } : {}), slots_used: l.slots_used } : m;
}

/** One setting of the GitHub App is off: "Enable Device Flow". `crsp login` cannot sign anyone in until the owner of the
 * App turns it on, so the page names the setting and links to the App's settings page (github-integration R5.14). */
function DeviceFlowOffNote({ url }: { url?: string | undefined }) {
  return (
    <Message
      tone="needs-you"
      action={
        url ? (
          <ExternalButton href={url}>Open the App settings</ExternalButton>
        ) : undefined
      }
    >
      Device Flow is off for the GitHub App, so crsp login cannot sign anyone in. Turn on
      &quot;Enable Device Flow&quot; in the App settings on GitHub.
    </Message>
  );
}

/** The App-gone banner (github-integration R5.6): GitHub work is stopped, jobs that run keep running, and the
 * setup wizard is offered again. Nothing is drawn while the App answers or while the answer is not known. */
export function AppGoneBanner() {
  const client = useClient();
  const { result } = useLoad(
    () => unwrap(client.GET('/api/v1/github/app-health')),
    [client],
  );
  const health = result.state === 'ready' ? result.data : undefined;
  if (health && !health.gone && health.device_flow_off)
    return <DeviceFlowOffNote url={health.settings_url} />;
  if (!health?.gone) return null;
  return (
    <Message
      tone="problem"
      action={<TextLink to="/setup?wizard=1">Run the setup wizard again</TextLink>}
    >
      The GitHub App is gone. {health.reason ?? ''} crsp has stopped its GitHub work. Jobs
      that are running keep running.
    </Message>
  );
}
