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
  InlineFacts,
  Facts,
  LinkButton,
  Message,
  Button,
  Cluster,
  Progress,
  SelectField,
  ChoiceChips,
  ChoiceField,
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
  Table,
  Wizard,
  useNow,
  type WizardPhase,
} from '@snap/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { fileNameOf, saveBlob } from '../../api/download';
import { Ask } from '../common';
import {
  scanRead,
  scanRun,
  scanStop,
  scanSettingGet,
  scanSettingPut,
  type FoundMachine,
  type NetworkScanResult,
  type NetworkScanSetting,
} from './scanApi';
import { SCAN_WORDS } from './scanWords';
import { TIMING } from '../../timing';
import {
  awsDelete,
  awsGet,
  awsPost,
  perHour,
  type AwsCatalog,
  type AwsLaunch,
} from '../setup/awsApi';

type JoinCode = Schemas['JoinCode'];
type Machine = Schemas['Machine'];
type OS = Schemas['OS'];
type Progress = NonNullable<JoinCode['progress']>;
type Method = 'copy' | 'ssh' | 'download';
type ThisPc = Schemas['ThisPc'];
type Target = 'this-pc' | 'other' | 'cloud';

type Way = 'command' | 'this-pc' | 'ssh' | 'installer' | 'cloud';
const WAY_LABELS: readonly { value: Way; label: string }[] = [
  { value: 'command', label: 'Run a command' },
  { value: 'this-pc', label: 'This PC' },
  { value: 'ssh', label: 'Over SSH' },
  { value: 'installer', label: 'Installer file' },
  { value: 'cloud', label: 'Cloud machine (AWS)' },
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

/** LOOK389 (D696): Scanning follows Where for a Local machine; Cloud machine has none.
 * LOOK383 (D673): the steps that apply to the picks. Where, then System, then How it joins (Local machine only);
 * Config only for Over SSH and Cloud machine; then Review, Joining, Done. */
function stepNames(cloud: boolean, config: boolean): string[] {
  return [
    'Where',
    ...(cloud ? [] : [SCAN_WORDS.stepName]),
    'System',
    ...(cloud ? [] : ['How it joins']),
    ...(config ? ['Config'] : []),
    'Review',
    'Joining',
    'Done',
  ];
}

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const ADD_MACHINE_GUIDE = [
  'Choose where the machine runs, its system and how it joins. Nothing is installed yet.',
  'Set the values this way needs. Nothing is installed yet.',
  'Check the machine and how it joins, then go on.',
  'crsp makes a one-time join code and waits for the machine to connect.',
] as const;
const TTL_MINUTES = 15;

/** LOOK380 (D669): the words of Cloud machine (AWS), the way that keeps an EC2 instance in the pool (content.md, Cloud machine words). */
export const CLOUD_WORDS = {
  lead: 'crsp starts an EC2 instance in your AWS account. It joins the pool like any machine and keeps its caches between jobs. It runs, and AWS bills it by the hour, until you stop it.',
  paneTitle: 'Cloud machine',
  notConnected: 'AWS is not connected. Connect it once, then add cloud machines here.',
  region: 'Region',
  regionHelp: 'Where the instance starts.',
  image: 'Image',
  // LOOK384 (D679): macOS stays off on AWS; the line says why.
  noMac: 'AWS rents a Mac only as a whole host, paid for at least 24 hours. Add your own Mac for macOS jobs.',
  size: 'Size',
  sizeHelp: 'The instance type, with its CPUs, memory and price.',
  count: 'How many',
  countHelp: 'Each one is a machine of its own. From 1 to 10.',
  reviewNext: 'Next crsp starts the instance in AWS with the join command in its start-up data. Nothing runs in AWS before you press the button.',
  making: 'Starting the instance in AWS.',
  joining: 'The instance is starting. The agent on it joins the pool by itself.',
  stopped: 'The instance is ended in AWS and no machine joined.',
  cost: 'Cost',
  terminate: (ids: readonly string[]) =>
    `It keeps running and costs money until you end it. To stop it, terminate ${ids.join(', ')} in the AWS console, or remove the machine in Machines.`,
  review: 'Cost while it runs',
  startLabel: 'Start the instance',
  startBusy: 'Starting in AWS',
  guideReview: 'Check the instance and what it costs, then start it. Nothing is started yet.',
  guideJoining: 'crsp starts the instance in AWS and waits for its agent to join.',
  whereLabel: 'Where',
  whereLocal: 'Local machine',
  whereLocalHelp: 'A computer you run: crsp joins it with a command, an installer file, SSH, or this PC.',
  whereCloud: 'Cloud machine (AWS)',
  whereCloudHelp: 'crsp starts it in your AWS account and joins it by itself.',
  guideWhere: 'Choose where the machine runs. Nothing is installed yet.',
  guideSystem: 'Choose the system of the machine. Nothing is installed yet.',
  guideJoin: 'Choose how the machine joins the pool. Nothing is installed yet.',
  pickWhere: 'Pick where the machine runs first.',
} as const;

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

/** LOOK380 (D669): the four live steps of a cloud machine, in order. The instance starts first, then the agent joins. */
export const CLOUD_STEPS: readonly { id: AwsLaunch['state']; name: string }[] = [
  { id: 'launching', name: 'Starting the instance in AWS' },
  { id: 'connecting', name: 'Agent joining' },
  { id: 'runners', name: 'Runners created' },
  { id: 'ready', name: 'Machine ready' },
];

/** How many of the cloud steps are done for a launch state. */
export function cloudStepsDone(state: AwsLaunch['state']): number {
  const i = CLOUD_STEPS.findIndex((p) => p.id === state);
  return i < 0 ? 0 : state === 'ready' ? CLOUD_STEPS.length : i;
}

function ProgressSteps({
  at,
  steps = PROGRESS_STEPS,
  doneCount,
}: {
  at: Progress;
  steps?: readonly { id: string; name: string }[];
  doneCount?: number;
}) {
  const done = doneCount ?? stepsDone(at);
  return (
    <Facts
      items={steps.map((p, i) => ({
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
  // LOOK383 (D673): the first question has no answer until it is picked; sub is which pick shows while step is 0.
  const [where, setWhere] = useState<'' | 'local' | 'cloud'>('');
  const [sub, setSub] = useState(0);
  // LOOK368 (D91): the one question at Done, Yes preselected.
  const [containers, setContainers] = useState(true);
  // LOOK380 (D669): a cloud machine, the way that starts an EC2 instance in the owner's AWS account and keeps it.
  const [catalog, setCatalog] = useState<AwsCatalog | undefined>(undefined);
  const [region, setRegion] = useState('');
  const [instanceType, setInstanceType] = useState('');
  const [count, setCount] = useState(1);
  const [launch, setLaunch] = useState<AwsLaunch | undefined>(undefined);
  // LOOK389 (D696): the Scanning step of a local machine. `scanSetting` is the permission; `scan` the last result.
  const [scanSetting, setScanSetting] = useState<NetworkScanSetting | undefined>(undefined);
  const [scan, setScan] = useState<NetworkScanResult | undefined>(undefined);
  const [scanProblem, setScanProblem] = useState<string | undefined>(undefined);
  const [firewall, setFirewall] = useState(false);
  const [allowing, setAllowing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scanRun_ = useRef(0);
  const [scanPick, setScanPick] = useState('');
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
      setStep(4);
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
        // An older controller has no AWS answer: the wizard then offers no cloud machine.
        const aws = await awsGet<AwsCatalog>(client, '/api/v1/aws/catalog').catch(() => undefined);
        if (!on) return;
        if (aws) {
          setCatalog(aws);
          setRegion((r) => r || aws.default_region);
          setInstanceType((t) => t || aws.types[1]?.id || aws.types[0]?.id || '');
        }
        // LOOK372 (D648): opened for a system (`?os=`), the wizard stays on another machine of that system.
        if (storedJoin) {
          const join = await unwrap(
            client.GET('/api/v1/join-codes/{joinCodeId}', {
              params: { path: { joinCodeId: storedJoin } },
            }),
          );
          if (!on) return;
          if (join.state === 'joined') await finish(join, true);
          else if (join.state === 'waiting') {
            setStep(3);
            setPhase('paused');
          } else if (join.state === 'revoked') {
            setStep(4);
            setPhase('stopped');
          } else {
            setStep(4);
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
    setStep(3);
    setPhase('running');
    setProgress('waiting');
    live.current = true;
    try {
      await unwrap(client.POST('/api/v1/this-pc'));
    } catch (e) {
      live.current = false;
      setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
      setStep(4);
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

  // LOOK380: Cloud machine. One press starts the instance; the page then follows it until the agent has joined.
  // LOOK382 (D672): the image comes from the System pick; there is no image question.
  const cloudImage = catalog?.images.find((i) => i.os === os && i.arch === 'x64');
  const image = cloudImage?.id ?? '';
  const cloudType = catalog?.types.find((t) => t.id === instanceType);
  const startCloud = async () => {
    setStep(3);
    setPhase('running');
    setProgress('waiting');
    live.current = true;
    try {
      const made = await awsPost<AwsLaunch>(client, '/api/v1/aws/machines', {
        region,
        image,
        type: instanceType,
        count,
      });
      setLaunch(made);
    } catch (e) {
      live.current = false;
      setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
      setStep(4);
      setPhase('failed');
    }
  };

  useEffect(() => {
    if (phase !== 'running' || target !== 'cloud' || !launch) return;
    const timer = setInterval(() => {
      void awsGet<AwsLaunch>(client, `/api/v1/aws/machines/${launch.id}`)
        .then((l) => {
          if (!live.current) return;
          setLaunch(l);
          if (l.state === 'ready') {
            live.current = false;
            setStep(4);
            setPhase('done');
          }
        })
        .catch(() => undefined);
    }, TIMING.joinPollMs);
    return () => clearInterval(timer);
  }, [phase, target, launch, client]);

  // LOOK389 (D696): the scan runs on the step itself, behind the wizard's wait state (phase loading, UX-38). It runs only
  // when the owner allowed it in Settings; otherwise the step asks once.
  const runScan = async () => {
    const mine = ++scanRun_.current;
    setScanProblem(undefined);
    setFirewall(false);
    setScanPick('');
    setScan(undefined);
    try {
      const setting = await scanSettingGet(client).catch(() => ({ enabled: false }));
      if (mine !== scanRun_.current) return;
      setScanSetting(setting);
      if (!setting.enabled) return;
      setScanning(true);
      let r = await scanRun(client);
      for (;;) {
        if (mine !== scanRun_.current) return;
        setScan(r);
        if (r.state !== 'scanning') break;
        await new Promise((res) => setTimeout(res, TIMING.scanPollMs));
        if (mine !== scanRun_.current) return;
        r = await scanRead(client, r.id);
      }
    } catch (e) {
      if (mine !== scanRun_.current) return;
      if (e instanceof ApiError && e.code === 'firewall') setFirewall(true);
      else setScanProblem(`${SCAN_WORDS.failed} ${e instanceof Error ? e.message : ''}`.trim());
    }
    if (mine === scanRun_.current) setScanning(false);
  };
  /** Going on or back from the step stops a scan still running: it ends and the list stays as it was. */
  const endScan = () => {
    scanRun_.current++;
    if (scanning && scan) void scanStop(client, scan.id).catch(() => undefined);
    setScanning(false);
  };
  const allowScan = async () => {
    setAllowing(true);
    try {
      await scanSettingPut(client, true);
    } catch (e) {
      setAllowing(false);
      setScanProblem(`${SCAN_WORDS.failed} ${e instanceof Error ? e.message : ''}`.trim());
      return;
    }
    setAllowing(false);
    await runScan();
  };
  /** What the pick on the Scanning step fills in: a found machine sets System and How it joins (SSH when it is open). */
  const applyScanPick = () => {
    if (scanPick === 'this-pc') {
      pickWay('this-pc');
      return;
    }
    const f = scan?.found.find((x) => `found:${x.id}` === scanPick);
    setTarget('other');
    if (f) {
      setOs(f.os);
      setMethod(f.join === 'ssh' ? 'ssh' : 'copy');
      if (f.join === 'ssh') {
        setHost(f.address);
        setPort(22);
      }
    }
  };

  // Planning: the install command for the chosen system.
  const toReview = async () => {
    if (target === 'cloud') {
      // A cloud machine has no install command: the instance starts with the join command in its start-up data.
      setStep(2);
      setPhase('ready-to-review');
      return;
    }
    setStep(2);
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
    setStep(3);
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
        setStep(2);
        setPhase('ready-to-review');
        return;
      }
      if (
        method === 'download' &&
        e instanceof ApiError &&
        (e.status < 500 || e.status === 501)
      ) {
        setDownloadError(e.message);
        setStep(2);
        setPhase('ready-to-review');
        return;
      }
      if (method === 'ssh' && e instanceof ApiError && e.status < 500) {
        setSshError(e.message);
        setStep(2);
        setPhase('ready-to-review');
        return;
      }
      setProblem(e instanceof Error ? e.message : 'Could not make a join code.');
      setStep(4);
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
            setStep(4);
            setPhase('failed');
          } else if (join.state === 'revoked') {
            live.current = false;
            setStep(4);
            setPhase('stopped');
          }
        })
        .catch(() => undefined);
    }, TIMING.joinPollMs);
    return () => clearInterval(timer);
  }, [phase, created, client, finish, onDone]);

  const stop = async () => {
    if (target === 'cloud') {
      // The instance is ended in AWS and no machine joins.
      live.current = false;
      setStopping(true);
      try {
        if (launch) await awsDelete(client, `/api/v1/aws/machines/${launch.id}`);
      } catch {
        // It may already be gone.
      }
      setStopping(false);
      setStep(4);
      setPhase('stopped');
      return;
    }
    if (!created) {
      // Add this PC has no join code to withdraw: stopping ends the wait.
      live.current = false;
      setStep(4);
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
    setStep(4);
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
    setLaunch(undefined);
    live.current = false;
    setStep(0);
    setSub(0);
    setWhere('');
    setScan(undefined);
    setScanPick('');
    setTarget('other');
    setPhase('first-run');
  };

  const next = async () => {
    if (sub < lastSub) {
      if (kinds[sub] === 'scan') {
        applyScanPick();
        endScan();
      }
      setSub(sub + 1);
      if (kinds[sub + 1] === 'scan') void runScan();
      return;
    }
    // This PC needs no install command: Review comes at once, and Add this PC is pressed there.
    if (target === 'this-pc') {
      setStep(2);
      setPhase('ready-to-review');
      return;
    }
    // LOOK382 (D672): Over SSH and Cloud machine go on to Config; the others skip it.
    if (target === 'cloud' || method === 'ssh') {
      setErrors([]);
      setStep(1);
      setPhase('first-run');
      return;
    }
    await toReview();
  };
  // The Config step: check its values, then Review.
  const fromConfig = async () => {
    const problems: string[] = [];
    if (target === 'cloud') {
      if (!catalog?.connected)
        problems.push('Connect AWS first, in Setup > Pool > Cloud connectors.');
      if (!Number.isInteger(count) || count < 1 || count > 10)
        problems.push('Enter a count from 1 to 10.');
    } else {
      if (!host.trim()) problems.push('Enter the host name or address.');
      if (!user.trim()) problems.push('Enter the user name.');
      if (!identity.trim()) problems.push('Paste the SSH key file.');
    }
    setErrors(problems);
    if (problems.length) return;
    await toReview();
  };
  const usingSsh = method === 'ssh';
  const addingThisPc = target === 'this-pc';
  const addingCloud = target === 'cloud';
  const way: Way = addingThisPc
    ? 'this-pc'
    : addingCloud
      ? 'cloud'
      : method === 'copy'
      ? 'command'
      : method === 'ssh'
        ? 'ssh'
        : 'installer';
  const pickWhere = (v: string) => {
    if (v === 'cloud') {
      setWhere('cloud');
      setTarget('cloud');
      // Cloud machines start Windows or Linux only; macOS is not offered on AWS.
      if (os === 'macos') setOs('linux');
    } else {
      setWhere('local');
      setTarget((t) => (t === 'cloud' ? 'other' : t));
    }
  };
  const pickWay = (v: string) => {
    if (v === 'this-pc') {
      setTarget('this-pc');
      // The system of this PC, read from the browser that runs on it.
      const sys = navigator.userAgent;
      setOs(/Windows/i.test(sys) ? 'windows' : /Mac/i.test(sys) ? 'macos' : 'linux');
    } else {
      setTarget('other');
      setMethod(v === 'command' ? 'copy' : v === 'ssh' ? 'ssh' : 'download');
    }
  };
  const ways = WAY_LABELS.filter(
    (w) => w.value !== 'cloud' && (w.value !== 'this-pc' || thisPc?.can_add),
  );
  const needsConfig = addingCloud || (target === 'other' && usingSsh);
  const names = stepNames(addingCloud, needsConfig);
  // The page keeps one internal step list (picks, Config, Review, Joining, Done); the shared wizard shows only the
  // steps that apply to the picks, and this maps the internal step to its place in that list.
  // LOOK389: the picks, in order. Scanning is only for a Local machine.
  const kinds: ('where' | 'scan' | 'system' | 'join')[] = addingCloud
    ? ['where', 'system']
    : ['where', 'scan', 'system', 'join'];
  const kind = kinds[sub] ?? 'where';
  const pickCount = kinds.length;
  const lastSub = pickCount - 1;
  const shown =
    step === 0 ? sub : step === 1 ? pickCount : pickCount + (needsConfig ? 1 : 0) + (step - 2);
  const cloudFacts = [
    { name: 'Region', value: region },
    {
      name: CLOUD_WORDS.image,
      value: cloudImage ? `${cloudImage.name}, ${cloudImage.arch}` : '',
    },
    {
      name: 'Size',
      value: cloudType
        ? `${count} x ${cloudType.id} (${cloudType.cpus} CPUs, ${cloudType.gb} GB each)`
        : '',
    },
    {
      name: CLOUD_WORDS.review,
      value: cloudType ? perHour(cloudType.usd_per_hour * count) : '',
    },
  ];
  let body;
  if (step === 0 && kind === 'scan') {
    const pool = SCAN_WORDS;
    // Found machines are a table (name, address, system, how it can join) with one Pick button on each row; the two other
    // ways are a short choice list under it. One pick at a time: choosing in one clears the other.
    const foundPicked = scanPick.startsWith('found:');
    const choices = [
      { value: 'manual', label: pool.manual, description: pool.manualHelp },
      ...(thisPc?.can_add
        ? [{ value: 'this-pc', label: pool.thisPc, description: pool.thisPcHelp }]
        : []),
    ];
    body = (
      <Stack>
        {(
          <>
            {scanSetting && !scanSetting.enabled ? (
              <Message
                tone="needs-you"
                action={
                  <Cluster>
                    <Button
                      onPress={() => void allowScan()}
                      busy={allowing}
                      busyLabel={pool.allowBusy}
                    >
                      {pool.allow}
                    </Button>
                    <LinkButton to="/settings/scan-network">{pool.openSetting}</LinkButton>
                  </Cluster>
                }
              >
                {pool.allowLine}
              </Message>
            ) : null}
            {firewall ? (
              <Message
                tone="needs-you"
                action={<Button onPress={() => void runScan()}>{pool.rescan}</Button>}
              >
                {pool.firewall}
              </Message>
            ) : null}
            {scanProblem ? <Message tone="problem">{scanProblem}</Message> : null}
            {scan && scan.state === 'done' && scan.found.length === 0 ? <Message tone="note">{pool.empty}</Message> : null}
            {scanning ? (
              <Stack gap="tight">
                <Text>
                  {pool.progress(scan?.scanned ?? 0, scan?.total ?? 254, scan?.found.length ?? 0)}
                </Text>
                <Progress
                  label={pool.scanning}
                  value={scan?.scanned ?? 0}
                  max={scan?.total ?? 254}
                />
              </Stack>
            ) : scan && scan.state === 'done' ? (
              <Text>{pool.finished(scan.total, scan.found.length)}</Text>
            ) : null}
            {scan && scan.found.length > 0 ? (
              <Table
                caption={pool.found}
                columns={[
                  { id: 'name', header: 'Name', cell: (f: FoundMachine) => f.name },
                  { id: 'address', header: 'Address', cell: (f: FoundMachine) => f.address },
                  {
                    id: 'system',
                    header: 'System',
                    cell: (f: FoundMachine) => `${OS_LABEL[f.os]} ${f.arch}`,
                  },
                  {
                    id: 'join',
                    header: 'How it can join',
                    cell: (f: FoundMachine) => pool.join(f.join),
                    wrap: true,
                  },
                ]}
                rows={scan.found}
                rowKey={(f: FoundMachine) => f.id}
                rowLabel={(f: FoundMachine) => f.name}
                fold="lines"
                {...(foundPicked ? { current: scanPick.slice(6) } : {})}
                action={{
                  label: 'Pick',
                  name: (f: FoundMachine) => f.name,
                  press: (f: FoundMachine) => ({
                    label: scanPick === `found:${f.id}` ? 'Picked' : 'Pick',
                    onPress: () => setScanPick(`found:${f.id}`),
                    disabled: Boolean(f.machine_id),
                    ...(f.machine_id ? { reason: pool.inPool } : {}),
                  }),
                }}
              />
            ) : null}
            <ChoiceField
              label={scan && scan.found.length > 0 ? 'Or add it another way' : 'Add it this way'}
              value={foundPicked ? '' : scanPick}
              onChange={setScanPick}
              choices={choices}
            />
            {scan && scan.skipped > 0 ? <Text>{pool.skipped(scan.skipped)}</Text> : null}
            {scanSetting?.enabled ? (
              <Cluster>
                <Button
                  onPress={() => {
                    endScan();
                    void runScan();
                  }}
                >
                  {pool.rescan}
                </Button>
              </Cluster>
            ) : null}
          </>
        )}
      </Stack>
    );
  } else if (step === 0 && kind === 'where') {
    body = (
      <Stack>
        <ChoiceField
          label={CLOUD_WORDS.whereLabel}
          value={where}
          onChange={pickWhere}
          choices={[
            {
              value: 'local',
              label: CLOUD_WORDS.whereLocal,
              description: CLOUD_WORDS.whereLocalHelp,
            },
            {
              value: 'cloud',
              label: CLOUD_WORDS.whereCloud,
              description: CLOUD_WORDS.whereCloudHelp,
              ...(catalog?.connected ? {} : { disabledReason: CLOUD_WORDS.notConnected }),
            },
          ]}
        />
      </Stack>
    );
  } else if (step === 0 && kind === 'system') {
    body = (
      <Stack>
        <ChoiceChips
          label="System"
          value={os}
          onChange={(v) => setOs(v as OS)}
          choices={[
            { value: 'linux', label: 'Linux' },
            {
              value: 'macos',
              label: 'macOS',
              ...(addingCloud ? { disabledReason: CLOUD_WORDS.noMac } : {}),
            },
            { value: 'windows', label: 'Windows' },
          ]}
        />
        {addingCloud ? <Text>{CLOUD_WORDS.lead}</Text> : <Text>{systemNote(os)}</Text>}
      </Stack>
    );
  } else if (step === 0) {
    body = (
      <Stack>
        <ChoiceChips
          label="How it joins"
          value={way}
          onChange={pickWay}
          choices={ways}
        />
        {addingThisPc ? (
          <Text>
            This PC runs the controller. It joins the pool by itself: no join code, no
            command and no installer.
          </Text>
        ) : (
          <Text>{systemNote(os)}</Text>
        )}
      </Stack>
    );
  } else if (step === 1) {
    // LOOK382 (D672): Config, only for the ways that need values.
    body = (
      <Stack>
        {os === 'windows' && usingSsh && !addingThisPc ? (
          <Message tone="note">
            A Windows machine needs the OpenSSH server, and the user must be an
            administrator.
          </Message>
        ) : null}
        {addingCloud && catalog ? (
          <Pane title={CLOUD_WORDS.paneTitle}>
            <Stack>
              <ErrorSummary errors={errors} />
              {catalog.connected ? null : (
                <Message
                  tone="needs-you"
                  action={
                    <LinkButton to="/pool/configuration/cloud">Open Cloud connectors</LinkButton>
                  }
                >
                  {CLOUD_WORDS.notConnected}
                </Message>
              )}
              <FieldGrid>
                <SelectField
                  label={CLOUD_WORDS.region}
                  help={CLOUD_WORDS.regionHelp}
                  value={region}
                  choices={catalog.regions.map((r) => ({
                    value: r.id,
                    label: `${r.name}, ${r.id}`,
                  }))}
                  onChange={setRegion}
                />
                <SelectField
                  label={CLOUD_WORDS.size}
                  help={CLOUD_WORDS.sizeHelp}
                  value={instanceType}
                  choices={catalog.types
                    .filter((t) => !cloudImage || t.arch === cloudImage.arch)
                    .map((t) => ({
                      value: t.id,
                      label: `${t.id} (${t.cpus} CPUs, ${t.gb} GB, ${perHour(t.usd_per_hour)})`,
                    }))}
                  onChange={setInstanceType}
                />
                <NumberField
                  label={CLOUD_WORDS.count}
                  help={CLOUD_WORDS.countHelp}
                  value={count}
                  min={1}
                  max={10}
                  onChange={setCount}
                />
              </FieldGrid>
            </Stack>
          </Pane>
        ) : null}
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
  } else if (step === 2 && phase === 'failed') {
    body = (
      <Message tone="problem">
        Could not get the install command. {problem ?? 'The controller did not answer.'}
      </Message>
    );
  } else if (step === 2) {
    body = (
      <Stack>
        <Facts
          items={[
            { name: 'System', value: OS_LABEL[os] },
            ...(addingCloud ? cloudFacts : []),
            {
              name: 'How it joins',
              value: addingThisPc
                ? 'This PC, no join code or command'
                : addingCloud
                  ? 'crsp starts it with the join command in its start-up data'
                  : usingSsh
                  ? `Over SSH as ${user} on ${host}`
                  : method === 'download'
                    ? 'A downloaded installer'
                    : 'A copied command',
            },
            ...(addingThisPc || addingCloud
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
            : addingCloud
              ? CLOUD_WORDS.reviewNext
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
  } else if (step === 3 && addingCloud) {
    body = (
      <Stack>
        <Text>{launch ? CLOUD_WORDS.joining : CLOUD_WORDS.making}</Text>
        <ProgressSteps
          at="waiting"
          steps={CLOUD_STEPS}
          doneCount={launch ? cloudStepsDone(launch.state) : 0}
        />
      </Stack>
    );
  } else if (step === 3 && addingThisPc) {
    body = (
      <Stack>
        <Text>This PC joins the pool within a minute.</Text>
        <ProgressSteps at={progress} />
      </Stack>
    );
  } else if (step === 3) {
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
            : addingCloud
              ? CLOUD_WORDS.stopped
              : 'The join code is withdrawn and no machine joined.'}{' '}
          Start again to try once more.
        </Message>
      ) : (
        <Stack>
          <Message tone="done">The machine joined the pool.</Message>
          {addingCloud && launch ? (
            <>
              <InlineFacts
                items={[
                  { name: 'Name', value: launch.names.join(', ') },
                  { name: 'System', value: `${cloudImage?.os === 'windows' ? 'Windows' : 'Linux'} ${launch.arch}` },
                  { name: 'CPU', value: `${launch.cpus} CPUs each` },
                  { name: 'Memory', value: `${launch.gb} GB each` },
                  { name: 'Instance', value: `${launch.count} x ${launch.instance_type} in ${launch.region}` },
                  { name: CLOUD_WORDS.cost, value: perHour(launch.usd_per_hour) },
                ]}
              />
              <Message tone="note">
                {CLOUD_WORDS.terminate(launch.instance_ids)}
              </Message>
            </>
          ) : null}
          {/* LOOK376: the machine first, in the compact facts the machine page uses; then what it can run. */}
          {addingCloud ? null : machine ? (
            <InlineFacts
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
      steps={names}
      current={shown}
      guide={
        step === 3 && addingThisPc
          ? 'The controller on this PC adds it to the pool. Nothing to run.'
          : addingCloud && step === 2
            ? CLOUD_WORDS.guideReview
            : addingCloud && step === 3
              ? CLOUD_WORDS.guideJoining
              : step === 0
                ? {
                      where: CLOUD_WORDS.guideWhere,
                      scan: SCAN_WORDS.guide,
                      system: CLOUD_WORDS.guideSystem,
                      join: CLOUD_WORDS.guideJoin,
                    }[kind]
                : ADD_MACHINE_GUIDE[step]
      }
      phase={phase}
      reading="Reading the controller"
      progress={
        phase === 'running' && addingThisPc
          ? { text: 'Waiting for this PC to join' }
          : phase === 'running' && addingCloud
            ? {
                text: launch
                  ? (CLOUD_STEPS.find((p) => p.id === launch.state)?.name ?? CLOUD_WORDS.making)
                  : CLOUD_WORDS.making,
                value: launch ? cloudStepsDone(launch.state) : 0,
                max: CLOUD_STEPS.length,
              }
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
      noBack={step >= 3}
      onBack={() => {
        if (step >= 3) return;
        endScan();
        if (step === 0) {
          setSub(Math.max(0, sub - 1));
          return;
        }
        const i = step === 2 && !needsConfig ? 0 : Math.max(0, step - 1);
        setErrors([]);
        setStep(i);
        if (i === 0) setSub(lastSub);
        setPhase(i <= 1 ? 'first-run' : 'ready-to-review');
      }}
      onStep={(i) => {
        // i is the place in the shown list: the picks first, then Config when it applies.
        if (step >= 3 || i >= shown) return;
        endScan();
        setErrors([]);
        if (i < pickCount) {
          setStep(0);
          setSub(i);
          setPhase('first-run');
        } else {
          setStep(1);
          setPhase('first-run');
        }
      }}
      primary={
        step >= 2 && addingCloud
          ? {
              label: CLOUD_WORDS.startLabel,
              busyLabel: CLOUD_WORDS.startBusy,
              onPress: () => void startCloud(),
            }
          : step >= 2 && addingThisPc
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
                disabled:
                  (kind === 'where' && where === '') || (kind === 'scan' && scanPick === ''),
                reason: kind === 'scan' ? SCAN_WORDS.pickFirst : CLOUD_WORDS.pickWhere,
              }
            : step === 1
              ? {
                  label: 'Next',
                  busyLabel: 'Checking',
                  onPress: () => void fromConfig(),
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
      review={step === 2}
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
