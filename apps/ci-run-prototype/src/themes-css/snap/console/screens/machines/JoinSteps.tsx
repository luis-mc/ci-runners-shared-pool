// LOOK390 (D697, D698, D699, D706, D707, D708): the bodies of the new steps of Add a machine. The wizard (AddMachine.tsx)
// keeps the step, the lock, Stop and the busy state (UX-54); these parts draw the content of one step from the data it passes.
import {
  BulletList,
  Button,
  ChoiceChips,
  CheckRow,
  Cluster,
  CodeBlock,
  ErrorSummary,
  Facts,
  FieldGrid,
  LinkButton,
  Message,
  MoreSection,
  NumberField,
  Pane,
  Stack,
  Status,
  Steps,
  Text,
  TextAreaField,
  TextField,
  formatTimeLeft,
} from '@snap/ui';
import type { JoinLink, JoinPlan, MachineSetup, OsName } from './addApi';
import { JOIN_WORDS as W, OS_NAMES } from './joinWords';

export type JoinMethod = 'ssh' | 'link' | 'copy' | 'download';

/** Other ways to join, folded: the one way the step shows is the default, these are the rest (D698). */
export function WaysFold({
  value,
  onChange,
  ssh,
}: {
  value: JoinMethod;
  onChange: (v: JoinMethod) => void;
  /** The machine has SSH open, so Sign in over SSH is one of the ways. */
  ssh: boolean;
}) {
  return (
    <MoreSection title={W.otherWays}>
      <ChoiceChips
        label={W.waysLabel}
        value={value}
        onChange={(v) => onChange(v as JoinMethod)}
        choices={[
          ...(ssh ? [{ value: 'ssh', label: W.waySsh }] : []),
          { value: 'link', label: W.wayLink },
          { value: 'copy', label: W.wayCommand },
          { value: 'download', label: W.wayInstaller },
        ]}
      />
    </MoreSection>
  );
}

export interface SignInProps {
  host: string;
  onHost: (v: string) => void;
  user: string;
  onUser: (v: string) => void;
  how: 'password' | 'key';
  onHow: (v: 'password' | 'key') => void;
  password: string;
  onPassword: (v: string) => void;
  sudoDifferent: boolean;
  onSudoDifferent: (v: boolean) => void;
  sudoPassword: string;
  onSudoPassword: (v: string) => void;
  port: number;
  onPort: (v: number) => void;
  identity: string;
  onIdentity: (v: string) => void;
  os: OsName;
  errors: string[];
  note: string | undefined;
  ways: React.ReactNode;
}

/** Sign in (D697): a user and a password typed once, or a key file. The password is held in memory for this join only. */
export function SignInBody(p: SignInProps) {
  return (
    <Stack>
      {p.os === 'windows' ? (
        <Message tone="note">A Windows machine needs the OpenSSH server, and the user must be an administrator.</Message>
      ) : null}
      <Pane title={W.signInPane}>
        <Stack>
          <ErrorSummary errors={p.errors} />
          <ChoiceChips
            label={W.how}
            value={p.how}
            onChange={(v) => p.onHow(v as 'password' | 'key')}
            choices={[
              { value: 'password', label: W.howPassword },
              { value: 'key', label: W.howKey },
            ]}
          />
          <FieldGrid>
            <TextField
              label={W.user}
              help={W.userHelp}
              value={p.user}
              onChange={p.onUser}
              autoComplete="username"
            />
            {p.how === 'password' ? (
              <TextField
                label={W.passwordOf(p.user)}
                help={W.passwordHelp}
                value={p.password}
                onChange={p.onPassword}
                secret
                autoComplete="current-password"
              />
            ) : (
              <TextAreaField
                label={W.howKey}
                help={W.keyHelp}
                value={p.identity}
                onChange={p.onIdentity}
                rows={6}
                mono
                width="full"
              />
            )}
          </FieldGrid>
          {p.how === 'password' && p.os !== 'windows' ? (
            <>
              <CheckRow label={W.sudoDifferent} checked={p.sudoDifferent} onChange={p.onSudoDifferent} />
              {p.sudoDifferent ? (
                <TextField
                  label={W.sudoPassword}
                  help={W.sudoPasswordHelp}
                  value={p.sudoPassword}
                  onChange={p.onSudoPassword}
                  secret
                />
              ) : null}
            </>
          ) : null}
          <FieldGrid>
            <TextField label={W.host} help={W.hostHelp} value={p.host} onChange={p.onHost} />
            <NumberField label={W.port} help={W.portHelp} value={p.port} min={1} max={65535} onChange={p.onPort} />
          </FieldGrid>
                  </Stack>
      </Pane>
      {p.note ? <Message tone="problem">{p.note}</Message> : null}
      {p.ways}
    </Stack>
  );
}

export interface OpenProps {
  name: string;
  onName: (v: string) => void;
  /** The name came from the scan and is fixed. */
  nameFixed: boolean;
  os: OsName;
  onOs: (v: OsName) => void;
  osFixed: boolean;
  /** The sentence under the system pick. */
  systemNote: string;
  errors: string[];
  note: string | undefined;
  ways: React.ReactNode;
}

/** Open on that computer (D698): a machine with no remote sign-in. It needs only a name and a system. */
export function OpenBody(p: OpenProps) {
  return (
    <Stack>
      <Text>{W.openLead(p.name || 'the machine')}</Text>
      <ErrorSummary errors={p.errors} />
      {p.nameFixed ? null : <TextField label={W.nameLabel} help={W.nameHelp} value={p.name} onChange={p.onName} />}
      {p.osFixed ? null : (
        <>
          <ChoiceChips
            label={W.systemLabel}
            value={p.os}
            onChange={(v) => p.onOs(v as OsName)}
            choices={[
              { value: 'windows', label: 'Windows' },
              { value: 'macos', label: 'macOS' },
              { value: 'linux', label: 'Linux' },
            ]}
          />
          <Text>{p.systemNote}</Text>
        </>
      )}
      {p.note ? <Message tone="problem">{p.note}</Message> : null}
      {p.ways}
    </Stack>
  );
}

/** Review (D697, D699): what crsp will do, in the words of a person, and the one thing that stays on the machine. */
export function ReviewBody({
  name,
  address,
  os,
  arch,
  way,
  plan,
  note,
  containers,
  dockerToo,
  ask,
}: {
  name: string;
  address: string | undefined;
  os: OsName;
  arch: string;
  way: string;
  plan: JoinPlan | undefined;
  note: React.ReactNode;
  /** D711: the answer to the container question; the admin-rights list and the runner types follow it. */
  containers: boolean;
  dockerToo: boolean;
  /** The container question and the Docker tick, drawn by the page (it holds the answers). */
  ask: React.ReactNode;
}) {
  const needDocker = os !== 'macos' && (containers || dockerToo);
  const actions = plan
    ? [
        ...plan.actions.filter((a) => needDocker || !/docker group/i.test(a)),
        ...(needDocker ? [W.actionDocker(os)] : []),
      ]
    : [];
  const runnerTypes = plan
    ? os === 'macos' || containers
      ? plan.runner_types
      : [os === 'windows' ? 'Windows native' : W.runnersKept]
    : [];
  return (
    <Stack>
      {ask}
      <Facts
        items={[
          { name: W.reviewMachine, value: address ? `${name}, ${address}` : name },
          { name: W.reviewSystem, value: `${OS_NAMES[os]} ${arch === 'arm64' ? 'arm64' : 'x64'}` },
          ...(plan
            ? [
                {
                  name: W.reviewInstaller,
                  value: W.installerValue(plan.installer.system, plan.installer.arch, plan.installer.version),
                },
              ]
            : []),
          { name: W.reviewHow, value: way },
          ...(plan ? [{ name: W.reviewRunners, value: runnerTypes.join(', ') }] : []),
          ...(plan ? [{ name: W.reviewController, value: plan.controller.fingerprint }] : []),
        ]}
      />
      {plan ? (
        <Pane title={W.reviewActions}>
          <BulletList items={actions} label={W.reviewActions} />
        </Pane>
      ) : null}
      <Text>{W.leaves(name)}</Text>
      {note}
    </Stack>
  );
}

/** The wait of Open on that computer (D698, D708): the link, its QR code, the name it waits for and the time left. */
export function LinkWait({
  link,
  left,
  progressRows,
  previewTo,
}: {
  link: JoinLink | undefined;
  left: number | undefined;
  progressRows: React.ReactNode;
  previewTo: string | undefined;
}) {
  if (!link) return <Text>{W.makingLink}</Text>;
  return (
    <Stack>
      <Steps label={W.linkPane} steps={W.linkSteps(link.name)} />
      <Pane title={W.linkPane}>
        <Stack>
          <CodeBlock label={W.linkLabel} text={link.url} />
          {previewTo ? <LinkButton to={previewTo}>Preview the page on that computer</LinkButton> : null}
        </Stack>
      </Pane>
      <Pane title={W.qrPane}>
        <Text>{W.qrNote}</Text>
      </Pane>
      <Facts
        items={[
          { name: W.waitsFor, value: link.name },
          { name: W.expires, value: left === undefined ? '' : formatTimeLeft(left) },
          { name: W.fingerprint, value: link.fingerprint },
        ]}
      />
      <Text>{W.fingerprintHelp}</Text>
      {progressRows}
    </Stack>
  );
}

const ITEM_STATUS: Record<MachineSetup['items'][number]['state'], { kind: 'ok' | 'running' | 'off' | 'waiting' | 'failed'; word: string }> = {
  ready: { kind: 'ok', word: W.state.ready },
  missing: { kind: 'off', word: W.state.missing },
  installing: { kind: 'running', word: W.state.installing },
  restart: { kind: 'waiting', word: W.state.restart },
  failed: { kind: 'failed', word: W.state.failed },
};

/** The sub-step of an item: its state word, the time it took, and what it has now (42 of 118 MB). */
function stepStatus(st: NonNullable<MachineSetup['items'][number]['steps']>[number]) {
  const s = st.seconds ?? 0;
  const detail = st.detail && st.state === 'running' ? ` (${st.detail})` : '';
  if (st.state === 'done') return <Status kind="ok" word={W.stepDone(s)} />;
  if (st.state === 'running') return <Status kind="running" word={`${W.stepRunning(s)}${detail}`} />;
  if (st.state === 'failed') return <Status kind="failed" word={W.stepFailed(s)} />;
  return <Status kind="off" word={W.stepWaiting} />;
}

/** Get ready (D706): what the chosen runner types need, per item, and the restart question when one is due. */
export function ReadyBody({
  setup,
  onNotNow,
  onLater,
  onRetry,
}: {
  setup: MachineSetup;
  onNotNow: () => void;
  onLater: () => void;
  onRetry: () => void;
}) {
  const name = setup.machine_name;
  const allReady = setup.items.every((i) => i.state === 'ready');
  const withSteps = setup.items.some((i) => (i.steps?.length ?? 0) > 0 && setup.phase !== 'asking');
  return (
    <Stack>
      {setup.phase === 'asking' && setup.items.length > 0 ? <Text>{W.readyLead(name)}</Text> : null}
      {setup.items.length === 0 ? (
        <Message tone="done" dismissible={false}>{W.readyNothing(name)}</Message>
      ) : allReady && setup.phase === 'ready' ? (
        <Message tone="done" dismissible={false}>{W.readyNone(name)}</Message>
      ) : null}
      {setup.phase === 'installing' && setup.elapsed_s !== undefined ? (
        <Text>{W.timeLine(setup.elapsed_s, setup.left_min)}</Text>
      ) : null}
      {withSteps ? (
        setup.items.map((i) => (
          <Pane key={i.id} title={i.name}>
            <Stack>
              {i.from ? <Text>{W.fromLine(i.from, i.version)}</Text> : null}
              {(i.steps?.length ?? 0) > 0 ? (
                <Facts items={(i.steps ?? []).map((st) => ({ name: st.name, value: stepStatus(st) }))} />
              ) : (
                <Status kind={ITEM_STATUS[i.state].kind} word={ITEM_STATUS[i.state].word} />
              )}
              {i.failure ? (
                <Message
                  tone="problem"
                  dismissible={false}
                  action={<Button onPress={onRetry}>{W.tryAgain}</Button>}
                >
                  {W.itemFailed(i.failure.step, i.failure.reason)}
                </Message>
              ) : null}
            </Stack>
          </Pane>
        ))
      ) : setup.items.length > 0 ? (
        <Facts
          items={setup.items.map((i) => ({
            name: i.name,
            value: <Status kind={ITEM_STATUS[i.state].kind} word={ITEM_STATUS[i.state].word} />,
          }))}
        />
      ) : null}
      {setup.output && setup.output.length > 0 && setup.phase !== 'asking' ? (
        <MoreSection title={W.showOutput}>
          <CodeBlock text={setup.output.join('\n')} label={W.outputLabel} wrap={false} />
        </MoreSection>
      ) : null}
      {setup.phase === 'asking' ? (
        <Cluster>
          <Button onPress={onNotNow}>{W.notNow}</Button>
        </Cluster>
      ) : null}
      {setup.phase === 'needs_restart' ? (
        <Message
          tone="needs-you"
          dismissible={false}
          action={<Button onPress={onLater}>{W.later}</Button>}
        >
          {`${W.restartNeeded(name)}${setup.signed_in ? ` ${W.signedIn(setup.signed_in)}` : ''}`}
        </Message>
      ) : null}
      {setup.phase === 'later' ? (
        <Message tone="needs-you" dismissible={false}>{W.laterNote(name)}</Message>
      ) : null}
      {setup.phase === 'skipped' ? (
        <Message tone="needs-you" dismissible={false}>{W.skippedNote(name)}</Message>
      ) : null}
    </Stack>
  );
}
