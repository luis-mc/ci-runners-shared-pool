// CRSP882 (aws-overflow 4.2, 4.3): the Connect AWS wizard and the connected view of the AWS tab. The page passes data only: the
// step, the lock, Stop and the busy state are the shared wizard's (UX-54). The server keeps the connection, so a reload reads it
// again: connecting reads Paused, connected reads Done after reload (UX-19, UX-30).
import {
  BulletList,
  CheckRow,
  ExportButton,
  FactGrid,
  FieldGrid,
  Message,
  NumberField,
  QuestionCard,
  SelectField,
  Stack,
  Steps,
  Text,
  TextField,
  TextLink,
  Wizard,
  type WizardPhase,
  type WizardProgressRow,
} from '@crsp/ui';
import { useState } from 'react';
import { errorText, unwrap, useClient, type Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { AWS_CONNECT_WORDS as W } from './awsConnectWords';

export type AwsConnection = Schemas['AwsConnection'];

/** The regions the wizard offers: a drop-down, because there are more than 6 (UX-22). */
const REGIONS = [
  'eu-west-1',
  'eu-west-2',
  'eu-west-3',
  'eu-central-1',
  'eu-north-1',
  'eu-south-1',
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'ca-central-1',
  'sa-east-1',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-northeast-1',
  'ap-south-1',
] as const;

/** The region nearest by the time zone of this browser (aws-overflow Q8); eu-west-1 when it cannot tell. */
export function nearestRegion(zone: string): string {
  if (zone.startsWith('America/')) {
    return /Los_Angeles|Vancouver|Phoenix|Denver/.test(zone) ? 'us-west-2' : 'us-east-1';
  }
  if (zone.startsWith('Asia/')) return 'ap-southeast-1';
  if (zone.startsWith('Australia/')) return 'ap-southeast-2';
  if (/Berlin|Paris|Madrid|Rome|Amsterdam|Vienna|Zurich|Warsaw/.test(zone))
    return 'eu-central-1';
  return 'eu-west-1';
}

const CHECK_STATUS: Record<string, WizardProgressRow['status']> = {
  ok: 'done',
  failed: 'failed',
  skipped: 'later',
};

/** The 7 checks as the wizard's progress rows (glyph and word, never colour alone, UX-58). */
export function checkRows(c: AwsConnection): WizardProgressRow[] {
  return (c.checks ?? []).map((k) => ({
    name: k.label,
    status: CHECK_STATUS[k.state] ?? 'later',
    ...(k.detail ? { detail: k.detail } : {}),
  }));
}

interface Draft {
  region: string;
  sizes: string[];
  maxRunners: number;
  maxMinutes: number;
  monthly: number;
  idleHours: number;
}

const defaults = (): Draft => ({
  region: nearestRegion(Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''),
  sizes: ['c7a.xlarge'],
  maxRunners: 2,
  maxMinutes: 60,
  monthly: 20,
  idleHours: 8,
});

const draftOf = (c: AwsConnection): Draft => {
  const d = defaults();
  const l = c.limits;
  return {
    region: c.region ?? d.region,
    sizes:
      l?.instance_types && l.instance_types.length > 0 ? [...l.instance_types] : d.sizes,
    maxRunners: l?.max_runners ?? d.maxRunners,
    maxMinutes: l?.max_minutes ?? d.maxMinutes,
    monthly: l?.monthly_usd ?? d.monthly,
    idleHours: l?.idle_hours ?? d.idleHours,
  };
};

/** Where the wizard stands for a stored connection (what a reload shows). */
function startOf(c: AwsConnection): { phase: WizardPhase; step: number } {
  if (c.state === 'connected' || c.state === 'expiring')
    return { phase: 'done-after-reload', step: 3 };
  if (c.state === 'connecting') return { phase: 'paused', step: 2 };
  if (c.state === 'failed') return { phase: 'ready-to-review', step: 2 };
  return { phase: 'first-run', step: 0 };
}

const CONNECT = '/api/v1/aws/connection' as const;

export function AwsConnect({
  initial,
  cacheOn,
  reload,
}: {
  initial: AwsConnection;
  /** The S3 cache is on, so Disconnect leaves its bucket in AWS and says so (CRSP929). */
  cacheOn?: boolean;
  /** Asks the page to read the connection and the places again (the switch follows the connection). */
  reload: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const [conn, setConn] = useState<AwsConnection>(initial);
  const [{ phase, step }, setAt] = useState(() => startOf(initial));
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial));
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<string | undefined>(undefined);
  const blocked = session.can('admin') ? undefined : session.whyNot('admin');

  const put = (phase: WizardPhase, step: number) => setAt({ phase, step });
  const set = (patch: Partial<Draft>) => {
    setProblem(undefined);
    setDraft({ ...draft, ...patch });
  };
  const limitsBody = () => ({
    max_runners: draft.maxRunners,
    max_minutes: draft.maxMinutes,
    monthly_usd: draft.monthly,
    idle_hours: draft.idleHours,
    instance_types: draft.sizes,
  });

  const toReview = () => {
    if (!draft.region) return setProblem(W.needRegion);
    if (draft.sizes.length === 0) return setProblem(W.needSize);
    setProblem(undefined);
    put('ready-to-review', 1);
  };

  const begin = async () => {
    setBusy(true);
    put('running', 2);
    try {
      const c = await unwrap(
        client.POST(CONNECT, { body: { region: draft.region, limits: limitsBody() } }),
      );
      setConn(c);
      setProblem(undefined);
      put('ready-to-review', 2);
    } catch (e) {
      setProblem(errorText(e));
      put('failed', 1);
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setProblem(undefined);
    put('running', 2);
    try {
      const c = await unwrap(
        client.POST(CONNECT, {
          body: pasted.trim()
            ? { region: conn.region ?? draft.region, connection_string: pasted.trim() }
            : { region: conn.region ?? draft.region, recheck: true },
        }),
      );
      setConn(c);
      if (c.state === 'connected') {
        put('done', 3);
        reload();
      } else {
        put('ready-to-review', 2);
      }
    } catch (e) {
      setProblem(errorText(e));
      put('ready-to-review', 2);
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    try {
      const c = await unwrap(client.DELETE(CONNECT));
      setConn(c);
      setNote(W.stopped);
      put('stopped', 2);
      reload();
    } catch (e) {
      setProblem(errorText(e));
    }
  };

  const startAgain = () => {
    setConn({ state: 'not_connected' });
    setPasted('');
    setProblem(undefined);
    setNote(undefined);
    setDraft(defaults());
    put('first-run', 0);
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      const c = await unwrap(client.DELETE(CONNECT));
      setAsking(false);
      setConn(c);
      setNote(W.disconnected);
      setPasted('');
      put('first-run', 0);
      reload();
    } catch (e) {
      setProblem(errorText(e));
      setAsking(false);
    } finally {
      setBusy(false);
    }
  };

  const downloadStack = () => {
    const s = conn.stack;
    if (!s) return;
    const url = URL.createObjectURL(new Blob([s.body], { type: 'application/x-yaml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = s.name;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  let body;
  let primary: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    reason?: string;
    busyLabel?: string;
  };
  let guide: string | undefined;
  if (phase === 'first-run') {
    guide = undefined;
    body = (
      <Stack>
        <Text>{W.firstTitle}</Text>
        <BulletList items={W.firstLines} />
        {note ? <Message tone="done">{note}</Message> : null}
      </Stack>
    );
    primary = {
      label: W.start,
      onPress: () => put('planning', 0),
      disabled: Boolean(blocked),
      ...(blocked ? { reason: blocked } : {}),
    };
  } else if (step === 0) {
    body = (
      <Stack>
        <SelectField
          label={W.region}
          help={W.regionHelp}
          value={draft.region}
          choices={REGIONS.map((r) => ({ value: r, label: r }))}
          onChange={(region) => set({ region })}
        />
        <Stack>
          <Text>{W.sizes}</Text>
          <Text tone="muted">{W.sizesHelp}</Text>
          {W.sizeRows.map((s) => (
            <CheckRow
              key={s.id}
              label={s.label}
              checked={draft.sizes.includes(s.id)}
              onChange={(on) =>
                set({
                  sizes: W.sizeRows
                    .map((x) => x.id)
                    .filter((x) => (x === s.id ? on : draft.sizes.includes(x))),
                })
              }
            />
          ))}
        </Stack>
        <FieldGrid>
          <NumberField
            label={W.maxRunners}
            help={W.maxRunnersHelp}
            value={draft.maxRunners}
            min={1}
            max={50}
            onChange={(maxRunners) => set({ maxRunners })}
          />
          <NumberField
            label={W.maxMinutes}
            help={W.maxMinutesHelp}
            value={draft.maxMinutes}
            unit=" min"
            min={1}
            max={360}
            onChange={(maxMinutes) => set({ maxMinutes })}
          />
          <NumberField
            label={W.monthly}
            help={W.monthlyHelp}
            value={draft.monthly}
            unit="USD"
            min={1}
            max={1000000}
            onChange={(monthly) => set({ monthly })}
          />
          <NumberField
            label={W.idleHours}
            help={W.idleHoursHelp}
            value={draft.idleHours}
            min={1}
            max={168}
            onChange={(idleHours) => set({ idleHours })}
          />
        </FieldGrid>
        {problem ? <Message tone="problem">{problem}</Message> : null}
      </Stack>
    );
    primary = { label: W.next, onPress: toReview };
  } else if (step === 1) {
    body = (
      <Stack>
        <Text>{W.onThisComputer}</Text>
        <BulletList items={[W.onThisComputerLine]} />
        <Text>{W.inYourAccount}</Text>
        <BulletList
          items={W.stackLines(draft.region, draft.sizes.join(', '), draft.monthly)}
        />
        <Text tone="muted">{W.makeReason}</Text>
        {problem ? <Message tone="problem">{problem}</Message> : null}
      </Stack>
    );
    primary = { label: W.make, onPress: () => void begin() };
  } else if (step === 2) {
    const valid =
      pasted.trim().startsWith('v=1;') || (conn.state === 'failed' && !pasted.trim());
    body = (
      <Stack>
        {phase === 'paused' ? <Text>{W.paused}</Text> : null}
        <Text>{W.waitingAws}</Text>
        {conn.stack ? (
          <Stack>
            <Text tone="muted">{W.fileLine(conn.stack.name, conn.stack.sha256)}</Text>
            <ExportButton
              what="AWS file"
              label={W.download}
              onExport={() => {
                downloadStack();
                return Promise.resolve();
              }}
            />
            <TextLink external to={conn.stack.open_url ?? ''}>
              {W.openAws}
            </TextLink>
          </Stack>
        ) : null}
        <Steps label={W.guideTitle} steps={W.awsSteps} />
        <TextField
          label={W.paste}
          help={W.pasteHelp}
          value={pasted}
          mono
          onChange={(v) => {
            setPasted(v);
            setProblem(undefined);
          }}
        />
        {conn.state === 'failed' && conn.reason ? (
          <Message tone="problem">{conn.reason}</Message>
        ) : null}
        {problem ? <Message tone="problem">{problem}</Message> : null}
      </Stack>
    );
    primary = {
      label: conn.state === 'failed' ? W.testAgain : W.test,
      busyLabel: W.testing,
      onPress: () => void test(),
      disabled: !valid,
      ...(valid ? {} : { reason: W.needString }),
    };
  } else {
    body = (
      <Stack>
        <Message tone="done">{W.doneLine}</Message>
        <FactGrid
          items={[
            ...(conn.account_last4
              ? [{ name: W.account, value: W.accountEnds(conn.account_last4) }]
              : []),
            { name: W.regionFact, value: conn.region ?? '' },
            ...(conn.store ? [{ name: W.keysIn, value: conn.store }] : []),
            ...(conn.checked_at
              ? [{ name: W.lastCheck, value: new Date(conn.checked_at).toLocaleString() }]
              : []),
          ]}
        />
        {conn.state === 'expiring' ? <Message tone="note">{W.expiring}</Message> : null}
        {problem ? <Message tone="problem">{problem}</Message> : null}
      </Stack>
    );
    primary = { label: W.checkAgain, onPress: () => void test() };
  }

  const done = phase === 'done' || phase === 'done-after-reload';
  return (
    <Stack>
      <Wizard
        name={W.wizardName}
        steps={W.steps}
        current={step}
        phase={phase}
        embedded
        noBack={done || phase === 'first-run' || phase === 'running'}
        firstStep={0}
        review={phase === 'ready-to-review' && step === 1}
        guide={guide}
        primary={primary}
        canStop={phase === 'running' && step === 2 && busy}
        onStop={() => void stop()}
        onBack={() =>
          put(step === 1 ? 'planning' : 'ready-to-review', Math.max(0, step - 1))
        }
        onStartAgain={startAgain}
        onTryAgain={() => put('ready-to-review', 1)}
        donePrimary={{ label: W.checkAgain, onPress: () => void test() }}
        doneSecondary={{ label: W.disconnect, onPress: () => setAsking(true) }}
        endPrimary={{
          label: phase === 'paused' ? W.goOn : 'Start again',
          onPress: phase === 'paused' ? () => put('ready-to-review', 2) : startAgain,
        }}
        stateNote={phase === 'stopped' ? note : undefined}
        progressList={step >= 2 ? checkRows(conn) : undefined}
        progress={{ text: busy ? W.testing : '' }}
      >
        {body}
      </Wizard>
      {asking ? (
        <QuestionCard
          title={W.disconnectTitle}
          intro={W.disconnectIntro}
          items={cacheOn ? [...W.disconnectItems, W.disconnectCache] : W.disconnectItems}
          action={W.disconnect}
          busyLabel={W.disconnecting}
          busy={busy}
          onCancel={() => setAsking(false)}
          onConfirm={() => void disconnect()}
        />
      ) : null}
    </Stack>
  );
}
