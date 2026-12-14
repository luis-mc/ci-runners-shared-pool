// The "Add a machine" wizard (web-console 4.1 and 4.4, R5.17). Steps: Machine, Review, Joining, Done.
// Its behaviour comes from the shared wizard (UX-54); this page passes data only. The phase is read from the
// server: a stored join code that is still waiting with no live wait here reads Paused (UX-30).
// When the controller's own PC is not in the pool, step 1 offers Add this PC first: one press, no system, code or
// installer question; the controller's built-in agent joins by itself (CRSP496).
import { budgetTotals } from '../budgetWords';
import { MachineJoined, saveContainers } from '../runnermodel/MachineJoined';
import { MODEL_WORDS } from '../runnermodel/words';
import { ReadyDoor, needsEngine } from '../dependencies/ReadyDoor';
import {
  CodeBlock,
  Page,
  PageHeader,
  Pane,
  ErrorSummary,
  FactGrid,
  Facts,
  LinkButton,
  Message,
  ChoiceChips,
  FieldGrid,
  NumberField,
  Status,
  TextAreaField,
  TextField,
  formatTimeLeft,
  formatNumber,
  formatSize,
  Text,
  Stack,
  Steps,
  Wizard,
  useNow,
  type WizardPhase,
} from '@snap/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { fileNameOf, saveBlob } from '../../api/download';
import { Ask } from '../common';
import { TIMING } from '../../timing';

type JoinCode = Schemas['JoinCode'];
type Machine = Schemas['Machine'];
type OS = Schemas['OS'];
type Progress = NonNullable<JoinCode['progress']>;
type Method = 'copy' | 'ssh' | 'download';
type ThisPc = Schemas['ThisPc'];
type Target = 'this-pc' | 'other';

type Way = 'command' | 'this-pc' | 'ssh' | 'installer';
const WAY_LABELS: readonly { value: Way; label: string }[] = [
  { value: 'command', label: 'Run a command' },
  { value: 'this-pc', label: 'This PC' },
  { value: 'ssh', label: 'Over SSH' },
  { value: 'installer', label: 'Installer file' },
];

/** The note under the join way, per system (prototype Add a machine, pane 2). */
export function systemNote(os: OS): string {
  if (os === 'linux') return 'Needs Docker and a user that may use sudo.';
  if (os === 'macos') return 'Needs Apple silicon; crsp installs Tart for macOS jobs.';
  return 'Run it in an Administrator PowerShell. Jobs run as native Windows services.';
}

/** The system as the page says it (never the lowercase API value). */
const OS_LABEL: Record<OS, string> = {
  linux: 'Linux',
  macos: 'macOS',
  windows: 'Windows',
};

/** LOOK376: the format of the key, and where it comes from. The header line is joined at run time (secret scan). */
const SSH_KEY_HELP = `Paste the content of the PRIVATE key file, for example ~/.ssh/id_ed25519. It starts with ${['-----BEGIN', 'OPENSSH PRIVATE KEY-----'].join(' ')}. The matching public key must be in that user's authorized_keys file. crsp uses the key once for this join and never keeps it. There is no password option.`;

const STEPS = ['Machine', 'Review', 'Joining', 'Done'] as const;

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const ADD_MACHINE_GUIDE = [
  'Choose the computer to add and how it joins. Nothing is installed yet.',
  'Check the machine and how it joins, then go on.',
  'crsp makes a one-time join code and waits for the machine to connect.',
] as const;
const TTL_MINUTES = 15;

/** RES3: the three live steps of a join, in order, and the words the page says for each. */
export const PROGRESS_STEPS: readonly { id: Progress; name: string }[] = [
  { id: 'waiting', name: 'Waiting for the agent' },
  { id: 'connected', name: 'Agent connected' },
  { id: 'runners_ready', name: 'Runners created' },
  { id: 'ready', name: 'Machine ready' },
];

/** A controller that sends no progress for a joined code is an older one: it counts as ready. */
export function progressOf(join: JoinCode): Progress {
  if (join.progress) return join.progress;
  return join.state === 'joined' ? 'ready' : 'waiting';
}

/** LOOK376: how many of the four steps are done. The heading, the bar and the list all read this one number. */
export function stepsDone(at: Progress): number {
  return at === 'waiting' ? 0 : PROGRESS_STEPS.findIndex((p) => p.id === at) + 1;
}

function ProgressSteps({ at }: { at: Progress }) {
  const done = stepsDone(at);
  return (
    <Facts
      items={PROGRESS_STEPS.map((p, i) => ({
        name: p.name,
        value:
          i < done ? (
            <Status kind="ok" word="done" />
          ) : i === done ? (
            <Status kind="running" word="in progress" />
          ) : (
            <Status kind="off" word="not yet" />
          ),
      }))}
    />
  );
}

/** LOOK376: where the command goes and what to expect, per system (content.md, Add a machine joining words). */
export function commandSteps(os: OS): string[] {
  return [
    os === 'windows'
      ? 'On the machine, open PowerShell as administrator: right-click PowerShell and choose Run as administrator.'
      : 'On the machine, open a terminal as a user that may use sudo.',
    os === 'windows'
      ? 'Paste the command below and press Enter. The code in it shows once.'
      : 'Paste the command below and press Enter. It asks for the sudo password. The code in it shows once.',
    'Wait. The agent installs and connects, and this page moves on by itself.',
  ];
}

/** LOOK376: where the installer comes from, how it reaches the machine and how it runs, per system. */
export function installerSteps(os: OS, name: string): string[] {
  return [
    `Find the file ${name}. This page saved it when you pressed Download the installer.`,
    'Copy it to the machine, for example with a USB drive, a file share or scp.',
    os === 'windows'
      ? 'On the machine, double-click it and accept the administrator prompt.'
      : os === 'macos'
        ? 'On the machine, open it. If it does not open, run it with sh in Terminal.'
        : 'On the machine, open a terminal and run it with sh. It asks for sudo.',
    `The join code inside works once and lasts ${TTL_MINUTES} minutes. Delete the file after you use it. This page moves on by itself.`,
  ];
}

/** What to do with the downloaded file on the machine, per system (machines R5.65). */
export function downloadWords(os: OS, name: string): string {
  const saved = `The installer is saved as ${name}. It holds a one-time join code, valid ${TTL_MINUTES} minutes. Delete the file after you use it.`;
  if (os === 'windows')
    return `${saved} On the machine, double-click it and accept the administrator prompt.`;
  if (os === 'macos')
    return `${saved} On the machine, open it. If it does not open, run it with sh in Terminal.`;
  return `${saved} On the machine, run it with sh. It asks for sudo.`;
}

interface Props {
  /** The next action on Done, when the page has one (the first-run checklist goes on). */
  onDone?: (machine: Machine | undefined) => void;
}

export function AddMachineWizard({ onDone }: Props) {
  const client = useClient();
  const navigate = useNavigate();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const storedJoin = useRef(params.get('join')).current;

  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(0);
  // LOOK372 (D648): the Review's "Add a machine" for a system no machine runs opens with that system picked.
  const [os, setOs] = useState<OS>(
    () =>
      (['linux', 'windows', 'macos'] as const).find((x) => x === params.get('os')) ??
      'linux',
  );
  const [command, setCommand] = useState<string | undefined>(undefined);
  const [created, setCreated] = useState<
    { code: string; join: JoinCode; command: string } | undefined
  >(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [machine, setMachine] = useState<Machine | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const [method, setMethod] = useState<Method>('copy');
  const [host, setHost] = useState('');
  const [user, setUser] = useState('');
  const [port, setPort] = useState(22);
  const [identity, setIdentity] = useState('');
  const [progress, setProgress] = useState<Progress>('waiting');
  const [hostKey, setHostKey] = useState<string | undefined>(undefined);
  const [sshError, setSshError] = useState<string | undefined>(undefined);
  const [downloadError, setDownloadError] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<string[]>([]);
  const [thisPc, setThisPc] = useState<ThisPc | undefined>(undefined);
  const [target, setTarget] = useState<Target>('other');
  // LOOK368 (D91): the one question at Done, Yes preselected.
  const [containers, setContainers] = useState(true);
  const known = useRef<Set<string>>(new Set());
  const live = useRef(false);

  const finish = useCallback(
    async (join: JoinCode, afterReload: boolean) => {
      if (join.machine_id) {
        try {
          setMachine(
            await unwrap(
              client.GET('/api/v1/machines/{machineId}', {
                params: { path: { machineId: join.machine_id } },
              }),
            ),
          );
        } catch {
          setMachine(undefined);
        }
      }
      setStep(3);
      setPhase(afterReload ? 'done-after-reload' : 'done');
    },
    [client],
  );

  // Reading the controller: the machines that exist now, and the join code a reload left behind.
  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const list = await unwrap(client.GET('/api/v1/machines'));
        if (!on) return;
        known.current = new Set(list.items.map((m) => m.id));
        // An older controller has no this-pc answer: the wizard then offers other machines only.
        const pc = await unwrap(client.GET('/api/v1/this-pc')).catch(() => undefined);
        if (!on) return;
        setThisPc(pc);
        // LOOK372 (D648): opened for a system (`?os=`), the wizard stays on another machine of that system.
        if (pc?.can_add && !params.get('os')) {
          setTarget('this-pc');
          // The system of this PC, read from the browser that runs on it.
          const sys = navigator.userAgent;
          setOs(/Windows/i.test(sys) ? 'windows' : /Mac/i.test(sys) ? 'macos' : 'linux');
        }
        if (storedJoin) {
          const join = await unwrap(
            client.GET('/api/v1/join-codes/{joinCodeId}', {
              params: { path: { joinCodeId: storedJoin } },
            }),
          );
          if (!on) return;
          if (join.state === 'joined') await finish(join, true);
          else if (join.state === 'waiting') {
            setStep(2);
            setPhase('paused');
          } else if (join.state === 'revoked') {
            setStep(3);
            setPhase('stopped');
          } else {
            setStep(3);
            setProblem('The join code ran out before the agent joined.');
            setPhase('failed');
          }
          return;
        }
        setPhase('first-run');
      } catch (e) {
        if (!on) return;
        setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
        setPhase('failed');
      }
    })();
    return () => {
      on = false;
    };
  }, [client, storedJoin, finish]);

  // Add this PC: one press; the built-in agent joins on its next try, within a minute (CRSP496).
  const addThisPc = async () => {
    setStep(2);
    setPhase('running');
    setProgress('waiting');
    live.current = true;
    try {
      await unwrap(client.POST('/api/v1/this-pc'));
    } catch (e) {
      live.current = false;
      setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
      setStep(3);
      setPhase('failed');
    }
  };

  useEffect(() => {
    if (phase !== 'running' || target !== 'this-pc') return;
    const timer = setInterval(() => {
      void unwrap(client.GET('/api/v1/this-pc'))
        .then(async (pc) => {
          if (!live.current || !pc.in_pool) return;
          live.current = false;
          setProgress('ready');
          await finish(
            {
              id: '',
              state: 'joined',
              created_at: '',
              expires_at: '',
              ...(pc.machine_id ? { machine_id: pc.machine_id } : {}),
            },
            false,
          );
          if (onDone) onDone(undefined);
        })
        .catch(() => undefined);
    }, TIMING.joinPollMs);
    return () => clearInterval(timer);
  }, [phase, target, client, finish, onDone]);

  // Planning: the install command for the chosen system.
  const toReview = async () => {
    setStep(1);
    setPhase('planning');
    try {
      const cmds = await unwrap(client.GET('/api/v1/install-command'));
      setCommand(cmds.items.find((c) => c.os === os)?.command ?? '');
      setPhase('ready-to-review');
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
      setPhase('failed');
    }
  };

  // Joining: make the one-time code, then wait for the agent. The code never goes in a URL (R6.4).
  // Over SSH the controller runs the command itself; the key text is sent once and dropped here (RES3).
  const startJoining = async (confirmedHostKey?: string) => {
    setStep(2);
    setPhase('running');
    setProgress('waiting');
    setSshError(undefined);
    setDownloadError(undefined);
    live.current = true;
    try {
      if (method === 'download') {
        // The file is made only now, by this press: it mints the one-time code (machines R5.65).
        const res = await client.POST('/api/v1/join-files', {
          body: { os, ttl_minutes: TTL_MINUTES },
          parseAs: 'blob',
        });
        if (!res.response.ok) {
          const e = (
            res.error as { error?: { code?: string; message?: string } } | undefined
          )?.error;
          throw new ApiError(
            e?.code ?? 'internal',
            e?.message ?? `The controller answered ${res.response.status}.`,
            res.response.status,
          );
        }
        const id = res.response.headers.get('X-Join-Code-Id') ?? '';
        const name = fileNameOf(
          res.response.headers.get('Content-Disposition'),
          'crsp-join',
        );
        const join = await unwrap(
          client.GET('/api/v1/join-codes/{joinCodeId}', {
            params: { path: { joinCodeId: id } },
          }),
        );
        saveBlob(res.data instanceof Blob ? res.data : new Blob([]), name);
        setFileName(name);
        setCreated({ code: '', join, command: '' });
        const next = new URLSearchParams(params);
        next.set('join', join.id);
        setParams(next, { replace: true });
        return;
      }
      if (method === 'ssh') {
        const join = await unwrap(
          client.POST('/api/v1/join-codes/ssh', {
            body: {
              os,
              host: host.trim(),
              port,
              user: user.trim(),
              identity,
              ...(confirmedHostKey ? { host_fingerprint: confirmedHostKey } : {}),
            },
          }),
        );
        setIdentity('');
        setHostKey(undefined);
        setCreated({ code: '', join, command: '' });
        const next = new URLSearchParams(params);
        next.set('join', join.id);
        setParams(next, { replace: true });
        return;
      }
      const made = await unwrap(
        client.POST('/api/v1/join-codes', { body: { ttl_minutes: TTL_MINUTES } }),
      );
      const forOs =
        made.commands.items.find((c) => c.os === os)?.command ?? command ?? '';
      setCreated({ code: made.code, join: made.join_code, command: forOs });
      const next = new URLSearchParams(params);
      next.set('join', made.join_code.id);
      setParams(next, { replace: true });
    } catch (e) {
      live.current = false;
      if (e instanceof ApiError && e.code === 'needs_confirmation') {
        // The host key is asked once; nothing ran yet (UX-9).
        setHostKey(e.details[0]?.text ?? '');
        setStep(1);
        setPhase('ready-to-review');
        return;
      }
      if (
        method === 'download' &&
        e instanceof ApiError &&
        (e.status < 500 || e.status === 501)
      ) {
        setDownloadError(e.message);
        setStep(1);
        setPhase('ready-to-review');
        return;
      }
      if (method === 'ssh' && e instanceof ApiError && e.status < 500) {
        setSshError(e.message);
        setStep(1);
        setPhase('ready-to-review');
        return;
      }
      setProblem(e instanceof Error ? e.message : 'Could not make a join code.');
      setStep(3);
      setPhase('failed');
    }
  };

  useEffect(() => {
    if (phase !== 'running' || !created) return;
    const id = created.join.id;
    const timer = setInterval(() => {
      void unwrap(
        client.GET('/api/v1/join-codes/{joinCodeId}', {
          params: { path: { joinCodeId: id } },
        }),
      )
        .then(async (join) => {
          if (!live.current) return;
          setProgress(progressOf(join));
          if (join.state === 'joined' && progressOf(join) === 'ready') {
            live.current = false;
            await finish(join, false);
            if (onDone) onDone(undefined);
          } else if (join.state === 'expired') {
            live.current = false;
            setProblem('The join code ran out before the agent joined.');
            setStep(3);
            setPhase('failed');
          } else if (join.state === 'revoked') {
            live.current = false;
            setStep(3);
            setPhase('stopped');
          }
        })
        .catch(() => undefined);
    }, TIMING.joinPollMs);
    return () => clearInterval(timer);
  }, [phase, created, client, finish, onDone]);

  const stop = async () => {
    if (!created) {
      // Add this PC has no join code to withdraw: stopping ends the wait.
      live.current = false;
      setStep(3);
      setPhase('stopped');
      return;
    }
    setStopping(true);
    live.current = false;
    try {
      await unwrap(
        client.DELETE('/api/v1/join-codes/{joinCodeId}', {
          params: { path: { joinCodeId: created.join.id } },
        }),
      );
    } catch {
      // The code may already be gone; the wizard still ends at Done.
    }
    setStopping(false);
    setStep(3);
    setPhase('stopped');
  };

  const startAgain = () => {
    const next = new URLSearchParams(params);
    next.delete('join');
    setParams(next, { replace: true });
    setCreated(undefined);
    setCommand(undefined);
    setMachine(undefined);
    setProblem(undefined);
    setProgress('waiting');
    setHostKey(undefined);
    setSshError(undefined);
    setDownloadError(undefined);
    setFileName(undefined);
    setIdentity('');
    live.current = false;
    setStep(0);
    setPhase('first-run');
  };

  const next = async () => {
    // This PC needs no install command: Review comes at once, and Add this PC is pressed there.
    if (target === 'this-pc') {
      setStep(1);
      setPhase('ready-to-review');
      return;
    }
    if (method === 'ssh') {
      const problems: string[] = [];
      if (!host.trim()) problems.push('Enter the host name or address.');
      if (!user.trim()) problems.push('Enter the user name.');
      if (!identity.trim()) problems.push('Paste the SSH key file.');
      setErrors(problems);
      if (problems.length) return;
    }
    await toReview();
  };
  const usingSsh = method === 'ssh';
  const addingThisPc = target === 'this-pc';
  const way: Way = addingThisPc
    ? 'this-pc'
    : method === 'copy'
      ? 'command'
      : method === 'ssh'
        ? 'ssh'
        : 'installer';
  const pickWay = (v: string) => {
    if (v === 'this-pc') setTarget('this-pc');
    else {
      setTarget('other');
      setMethod(v === 'command' ? 'copy' : v === 'ssh' ? 'ssh' : 'download');
    }
  };
  const ways = WAY_LABELS.filter((w) => w.value !== 'this-pc' || thisPc?.can_add);
  let body;
  if (step === 0) {
    body = (
      <Stack>
        {/* CRSP412 (CORE-7, component 43): the two short choice lists share one row on a wide screen. */}
        <FieldGrid>
          <ChoiceChips
            label="System"
            value={os}
            onChange={(v) => setOs(v as OS)}
            choices={[
              { value: 'linux', label: 'Linux' },
              { value: 'macos', label: 'macOS' },
              { value: 'windows', label: 'Windows' },
            ]}
          />
          <ChoiceChips
            label="How it joins"
            value={way}
            onChange={pickWay}
            choices={ways}
          />
        </FieldGrid>
        {os === 'windows' && usingSsh && !addingThisPc ? (
          <Message tone="note">
            A Windows machine needs the OpenSSH server, and the user must be an
            administrator.
          </Message>
        ) : null}
        {addingThisPc ? (
          <Text>
            This PC runs the controller. It joins the pool by itself: no join code, no
            command and no installer.
          </Text>
        ) : (
          <Text>{systemNote(os)}</Text>
        )}
        {usingSsh ? (
          <Pane title="Sign in over SSH">
            <Stack>
              <ErrorSummary errors={errors} />
              <TextField
                label="Host"
                help="A name or an IP address the controller can reach, for example build-box.lan or 192.168.1.20."
                value={host}
                onChange={setHost}
                width="full"
              />
              <TextField
                label="User"
                help={
                  os === 'windows'
                    ? 'An administrator account on the machine.'
                    : 'An account on the machine that may use sudo without a password.'
                }
                value={user}
                onChange={setUser}
              />
              <NumberField
                label="SSH port"
                help="22 unless the machine's SSH server uses another port."
                value={port}
                min={1}
                max={65535}
                onChange={setPort}
              />
              <TextAreaField
                label="SSH key file"
                help={SSH_KEY_HELP}
                value={identity}
                onChange={setIdentity}
                rows={6}
                mono
                width="full"
              />
            </Stack>
          </Pane>
        ) : null}
      </Stack>
    );
  } else if (step === 1 && phase === 'failed') {
    body = (
      <Message tone="problem">
        Could not get the install command. {problem ?? 'The controller did not answer.'}
      </Message>
    );
  } else if (step === 1) {
    body = (
      <Stack>
        <Facts
          items={[
            { name: 'System', value: OS_LABEL[os] },
            {
              name: 'How it joins',
              value: addingThisPc
                ? 'This PC, no join code or command'
                : usingSsh
                  ? `Over SSH as ${user} on ${host}`
                  : method === 'download'
                    ? 'A downloaded installer'
                    : 'A copied command',
            },
            ...(addingThisPc
              ? []
              : [
                  {
                    name: 'Join code',
                    value: `Lasts ${TTL_MINUTES} minutes and works once`,
                  },
                ]),
          ]}
        />
        <Text>
          {addingThisPc
            ? 'The controller on this PC adds it to the pool within a minute.'
            : usingSsh
              ? 'crsp signs in once with your key and runs the install command.'
              : method === 'download'
                ? 'Next you get an installer file with the join code in it.'
                : 'Next you get one command with the join code in it.'}
        </Text>
        {sshError ? (
          <Message tone="problem">Could not join over SSH. {sshError}</Message>
        ) : null}
        {downloadError ? (
          <Message tone="problem">Could not make the installer. {downloadError}</Message>
        ) : null}
      </Stack>
    );
  } else if (step === 2 && addingThisPc) {
    body = (
      <Stack>
        <Text>This PC joins the pool within a minute.</Text>
        <ProgressSteps at={progress} />
      </Stack>
    );
  } else if (step === 2) {
    const left = created ? Date.parse(created.join.expires_at) - now : undefined;
    body = (
      <Stack>
        {phase === 'paused' ? (
          <Message tone="needs-you">
            Paused. The wait for the agent ended when this page closed. Start again to
            make a new join code.
          </Message>
        ) : null}
        {created ? (
          <>
            {created.command ? (
              <>
                <Steps label="What to do with the command" steps={commandSteps(os)} />
                <CodeBlock label="Join command" text={created.command} />
              </>
            ) : fileName ? (
              <Steps
                label="What to do with the installer"
                steps={installerSteps(os, fileName)}
              />
            ) : (
              <Text>crsp ran the install command over SSH.</Text>
            )}
            <ProgressSteps at={progress} />
            <Facts
              items={[
                {
                  name: 'Time left',
                  value: left === undefined ? '' : formatTimeLeft(left),
                },
              ]}
            />
          </>
        ) : (
          <Text>Making the join code.</Text>
        )}
      </Stack>
    );
  } else {
    body =
      phase === 'failed' ? (
        <Message tone="problem">
          The machine did not join. {problem ?? ''} Try again to make a new join code.
        </Message>
      ) : phase === 'stopped' ? (
        <Message tone="note">
          Stopped.{' '}
          {addingThisPc
            ? 'No machine joined.'
            : 'The join code is withdrawn and no machine joined.'}{' '}
          Start again to try once more.
        </Message>
      ) : (
        <Stack>
          <Message tone="done">The machine joined the pool.</Message>
          {/* LOOK376: the machine first, in the compact facts the machine page uses; then what it can run. */}
          {machine ? (
            <FactGrid
              dense
              items={[
                { name: 'Name', value: machine.name },
                { name: 'System', value: `${OS_LABEL[machine.os]} ${machine.arch}` },
                { name: 'CPU', value: machine.facts?.cpu_model ?? 'not reported' },
                {
                  name: 'Memory',
                  // LOOK372 (D646): the same GB as the CI budget below.
                  value: machine.facts?.memory_bytes
                    ? `${budgetTotals(machine).gb} GB`
                    : 'not reported',
                },
                {
                  name: 'Backends found',
                  value:
                    machine.backends
                      .filter((b) => b.present)
                      .map((b) => b.name)
                      .join(', ') || formatNumber(0),
                },
              ]}
            />
          ) : (
            <Facts items={[{ name: 'Machines joined', value: '1' }]} />
          )}
          {machine && machine.backends.some((b) => b.usable && !b.allowed) ? (
            <Message
              tone="needs-you"
              action={
                <LinkButton to={`/pool/machines/${machine.id}`}>
                  Open the machine
                </LinkButton>
              }
            >
              {`${machine.backends
                .filter((b) => b.usable && !b.allowed)
                .map((b) => b.name)
                .join(
                  ', ',
                )} is installed on this machine but not turned on. Open the machine, tick it and press Save to let it run runners.`}
            </Message>
          ) : null}
          {machine &&
          needsEngine(machine, 'linux') &&
          !machine.backends.some((b) => b.usable) ? (
            <ReadyDoor
              machine={machine}
              os="linux"
              kind="ephemeral"
              back="/pool/machines"
              words={`No container engine answers on ${machine.name}. Linux runners need one.`}
            />
          ) : null}
          {machine ? (
            <MachineJoined
              machineId={machine.id}
              containers={containers}
              onContainers={setContainers}
            />
          ) : null}
        </Stack>
      );
  }

  return (
    <Wizard
      name="Add a machine"
      steps={STEPS}
      current={step}
      guide={
        step === 2 && addingThisPc
          ? 'The controller on this PC adds it to the pool. Nothing to run.'
          : ADD_MACHINE_GUIDE[step]
      }
      phase={phase}
      reading="Reading the controller"
      progress={
        phase === 'running' && addingThisPc
          ? { text: 'Waiting for this PC to join' }
          : phase === 'running'
            ? {
                text: created
                  ? `${PROGRESS_STEPS.find((p) => p.id === progress)?.name ?? 'Waiting for the agent'}, ${formatTimeLeft(Date.parse(created.join.expires_at) - now)}`
                  : usingSsh
                    ? 'Signing in over SSH'
                    : method === 'download'
                      ? 'Making the installer'
                      : 'Making the join code',
                // LOOK376: a bar that fills with the steps done, never a full bar while the agent is still awaited.
                ...(created
                  ? { value: stepsDone(progress), max: PROGRESS_STEPS.length }
                  : {}),
              }
            : undefined
      }
      canStop
      stopping={stopping}
      onStop={() => void stop()}
      // LOOK369: Joining and Done have no Back: a join in progress is stopped, not left, and Done is the end.
      noBack={step >= 2}
      onBack={() => {
        if (step >= 2) return;
        const i = Math.max(0, step - 1);
        setStep(i);
        setPhase(i === 0 ? 'first-run' : 'ready-to-review');
      }}
      onStep={(i) => {
        if (step >= 2 || i >= 2) return;
        setStep(i);
        setPhase(i === 0 ? 'first-run' : 'ready-to-review');
      }}
      primary={
        step >= 1 && addingThisPc
          ? {
              label: 'Add this PC',
              busyLabel: 'Adding this PC',
              onPress: () => void addThisPc(),
            }
          : step === 0
            ? {
                label: 'Next',
                busyLabel: 'Checking',
                onPress: () => void next(),
              }
            : {
                label: usingSsh
                  ? 'Connect and install'
                  : method === 'download'
                    ? 'Download the installer'
                    : 'Get the command',
                busyLabel: 'Waiting for the machine',
                onPress: () => void startJoining(),
              }
      }
      review={step === 1}
      onStartAgain={startAgain}
      onTryAgain={startAgain}
      {...(onDone
        ? {}
        : {
            ...(machine
              ? {
                  // LOOK369: the next job is the machine's runners; the Add runners flow opens on this machine.
                  doneSecondary: {
                    label: MODEL_WORDS.saveAndOpen,
                    onPress: () => {
                      void saveContainers(client, machine.id, containers)
                        .catch(() => undefined)
                        .finally(() => void navigate(`/pool/machines/${machine.id}`));
                    },
                  },
                }
              : {}),
            donePrimary: machine
              ? {
                  label: 'Set up runners',
                  onPress: () => {
                    void saveContainers(client, machine.id, containers)
                      .catch(() => undefined)
                      .finally(
                        () =>
                          void navigate(
                            `/pool/runners/add?machine=${encodeURIComponent(machine.id)}`,
                          ),
                      );
                  },
                }
              : {
                  label: 'Open Machines',
                  onPress: () => void navigate('/pool/machines'),
                },
          })}
    >
      {body}
      <Ask
        title="Is this the host key?"
        action="Yes, sign in"
        busyLabel="Signing in"
        q={
          hostKey !== undefined
            ? {
                items: [`Host ${host} shows the key ${hostKey}`],
                waitsFor: [],
              }
            : undefined
        }
        busy={false}
        error={undefined}
        onCancel={() => setHostKey(undefined)}
        onConfirm={() => void startJoining(hostKey)}
      />
    </Wizard>
  );
}

export function AddMachinePage() {
  return (
    <Page>
      <PageHeader
        title="Add a machine"
        lead="Run one command on the computer. It joins the pool, crsp makes its runners and the machine shows up in Setup."
      />
      <Pane title="New machine">
        <AddMachineWizard />
      </Pane>
    </Page>
  );
}
