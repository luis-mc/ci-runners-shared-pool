// CRSP944 (design CRSP950 rows 12b and 13): the WSL memory cap. crsp proposes, the owner approves each time, crsp applies
// it only when the machine is idle, reads it back and says what changed.
import {
  Button,
  Cluster,
  Message,
  Pane,
  ProgressList,
  Stack,
  Text,
  formatDateTime,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { modelGet, modelPost } from '../../../runnermodel/api';
import { WSL_WORDS as W } from './words944';

interface Cap {
  state:
    | 'absent'
    | 'none'
    | 'proposed'
    | 'approved_waiting'
    | 'applying'
    | 'done'
    | 'failed'
    | 'job_arrived'
    | 'expired'
    | 'dismissed';
  current_gb: number;
  proposed_gb: number;
  previous_gb: number;
  need_gb: number;
  windows_gb: number;
  reclaim_before: string;
  others: string[];
  jobs_running: number;
  approved_by?: string;
  approved_at?: string;
  expires_at?: string;
  applied_at?: string;
  hidden_until?: string;
  reason?: string;
}

const when = (s: string | undefined) => (s ? formatDateTime(s) : '');

export function WslMemoryPane({ machineId }: { machineId: string }) {
  const client = useClient();
  const session = useSession();
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const path = `/api/v1/machines/${machineId}/wsl-cap`;
  const q = useLoad(() => modelGet<Cap>(client, path), [client, path], [tick]);
  // The console gets this over its live stream; the demo reads again every 2 s.
  useEffect(() => {
    const i = setInterval(() => setTick((n) => n + 1), 2000);
    return () => clearInterval(i);
  }, []);
  const c = q.result.state === 'ready' ? q.result.data : undefined;
  if (!c || c.state === 'absent') return null;
  const off = session.can('admin') ? undefined : session.whyNot('admin');
  const send = async (action: string) => {
    setBusy(true);
    await modelPost(client, path, { action });
    setBusy(false);
    setTick((n) => n + 1);
  };
  const button = (label: string, action: string, primary = false) => (
    <Button
      kind={primary ? 'primary' : 'default'}
      onPress={() => void send(action)}
      busy={busy}
      busyLabel={label}
      disabled={off !== undefined}
      reason={off}
    >
      {label}
    </Button>
  );
  const who = c.approved_by ? (
    <Text tone="muted">{W.who(c.approved_by, when(c.approved_at))}</Text>
  ) : null;
  const body = () => {
    switch (c.state) {
      case 'none':
        return <Text>{W.none(c.current_gb)}</Text>;
      case 'dismissed':
        return (
          <Cluster>
            <Text>{W.hidden(c.current_gb, when(c.hidden_until))}</Text>
            {button(W.again, 'withdraw')}
          </Cluster>
        );
      case 'proposed':
        return (
          <>
            <Message tone="needs-you">
              {W.ask(c.current_gb, c.need_gb, c.windows_gb, c.proposed_gb)}
            </Message>
            <Text tone="muted">
              {W.restart} {c.others.length > 0 ? W.stops(c.others.join(', ')) : ''}{' '}
              {W.reclaim}
            </Text>
            <Cluster>
              <Button
                kind="primary"
                onPress={() => void send('approve')}
                busy={busy}
                busyLabel={W.approving}
                disabled={off !== undefined}
                reason={off}
              >
                {W.approve}
              </Button>
              {button(W.notNow, 'dismiss')}
            </Cluster>
          </>
        );
      case 'approved_waiting':
        return (
          <>
            <Message tone="note" dismissible={false}>
              {W.waiting(c.proposed_gb, c.jobs_running, when(c.expires_at))}
            </Message>
            {who}
            <Cluster>{button(W.withdraw, 'withdraw')}</Cluster>
          </>
        );
      case 'applying':
        return (
          <>
            <Message tone="note" dismissible={false}>
              {W.applying(c.proposed_gb)}
            </Message>
            <ProgressList label={W.title} steps={W.steps} at={2} />
            {who}
          </>
        );
      case 'done':
        return (
          <>
            <Message tone="done">
              {W.done(c.current_gb, c.previous_gb)} {W.doneReclaim(c.reclaim_before)}
            </Message>
            <Text tone="muted">
              {W.who(c.approved_by ?? '', when(c.approved_at))}{' '}
              {W.applied(when(c.applied_at))}
            </Text>
          </>
        );
      case 'failed':
        return (
          <>
            <Message tone="problem">{W.failed(c.reason ?? '', c.current_gb)}</Message>
            {who}
            <Cluster>{button(W.again, 'withdraw')}</Cluster>
          </>
        );
      case 'job_arrived':
        return (
          <>
            <Message tone="needs-you">{W.jobArrived(when(c.expires_at))}</Message>
            {who}
            <Cluster>{button(W.withdraw, 'withdraw')}</Cluster>
          </>
        );
      case 'expired':
        return (
          <>
            <Message tone="needs-you">{W.expired(when(c.expires_at))}</Message>
            {who}
            <Cluster>{button(W.again, 'withdraw')}</Cluster>
          </>
        );
    }
  };
  return (
    <Pane title={W.title} id="wsl-memory">
      <Stack>{body()}</Stack>
    </Pane>
  );
}
