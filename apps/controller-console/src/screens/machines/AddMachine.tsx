// The "Add a machine" wizard (web-console 4.1 and 4.4, R5.17). Steps: Machine, Review, Joining, Done.
// Its behaviour comes from the shared wizard (UX-54); this page passes data only. The phase is read from the
// server: a stored join code that is still waiting with no live wait here reads Paused (UX-30).
// When the controller's own PC is not in the pool, step 1 offers Add this PC first: one press, no system, code or
// installer question; the controller's built-in agent joins by itself (CRSP496).
import { ReadyDoor, needsEngine } from '../dependencies/ReadyDoor';
import {
  CodeBlock,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  InlineFacts,
  Facts,
  LinkButton,
  Message,
  Button,
  Cluster,
  Progress,
  ChoiceField,
  Status,
  TextField,
  Text,
  Stack,
  Steps,
  Table,
  Segmented,
  Wizard,
  type WizardPhase,
  JoinTable,
  type JoinTableAction,
  type JoinTableRow,
} from '@crsp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { fileNameOf, saveBlob } from '../../api/download';
import {
  ignoredAdd,
  ignoredGet,
  ignoredRemove,
  scanProbe,
  scanRead,
  scanRunRange,
  scanStop,
  scanSettingGet,
  scanSettingPut,
  type FoundMachine,
  type NetworkScanResult,
  type NetworkScanSetting,
} from './scanApi';
import { SCAN_WORDS } from './scanWords';
import {
  checkMake,
  checkRead,
  checkRetry,
  joinLinkMake,
  joinLinkRead,
  joinPlan,
  joinSsh,
  setupAct,
  setupMake,
  setupRead,
  type JoinLink,
  type JoinPlan,
  type MachineCheck,
  type MachineSetup,
  type SetupAction,
} from './addApi';
import { JOIN_TABLE_LABELS, JOIN_WORDS as JW } from './joinWords';
import { madeSummary, proposalPath } from '../runnermodel/RunnerProposal';
import { countLimit, sizeReason } from '../runnermodel/capacity';
import { modelGet, modelPost, type RunnerProposalData } from '../runnermodel/api';
import { PROPOSAL_WORDS as PW } from '../runnermodel/words';
import { JoinReview, keptEstimate, type KeptAnswer } from './JoinReview';
import {
  LinkWait,
  OpenBody,
  ReadyBody,
  SignInBody,
  WaysFold,
  type JoinMethod,
} from './JoinSteps';
import { actOnNeed, joinTableRows, useJoinRows, copyText } from './joinTracker';
import { TIMING } from '../../timing';
import type { MachineJoin, MachineNeed } from '../../api/machineJoins';

type JoinCode = Schemas['JoinCode'];
type Machine = Schemas['Machine'];
type OS = Schemas['OS'];
type Progress = NonNullable<JoinCode['progress']>;
type Method = JoinMethod;
type ThisPc = Schemas['ThisPc'];
type Target = 'this-pc' | 'other';

/** How often a running scan is read again (ms). */
const SCAN_POLL_MS = 700;

/** The note under the join way, per system (prototype Add a machine, pane 2). */
export function systemNote(os: OS): string {
  if (os === 'linux') return 'Needs Docker and a user that may use sudo.';
  if (os === 'macos') return 'Needs Apple silicon; crsp installs Tart for macOS jobs.';
  return 'Run it in an Administrator PowerShell. Jobs run as native Windows services.';
}

const GIB = 2 ** 30;
/** The machine's own CPUs and GB (the same numbers as the CI budget of the machine list). */
function shareTotals(m: Machine): { cpus: number; gb: number } {
  return {
    cpus: m.facts?.cores ?? 0,
    gb: Math.round((m.facts?.memory_bytes ?? 0) / GIB),
  };
}
/** "14 of 24 CPUs, 109 of 128 GB": the share of CI against the machine, from its budget percentages. */
function shareText(m: Machine): string {
  const t = shareTotals(m);
  if (t.cpus === 0 || t.gb === 0) return 'not known yet';
  const cpus = Math.round((t.cpus * m.settings.budget_cpu_pct) / 100);
  const gb = Math.round((t.gb * m.settings.budget_memory_pct) / 100);
  return `${cpus} of ${t.cpus} CPUs, ${gb} of ${t.gb} GB`;
}

/** The system as the page says it (never the lowercase API value). */
const OS_LABEL: Record<OS, string> = {
  linux: 'Linux',
  macos: 'macOS',
  windows: 'Windows',
};

/** LOOK376: the format of the key, and where it comes from. The header line is joined at run time (secret scan). */

/** The six steps of Add a machine, whatever is picked (LOOK417, F5): Find, Sign in or Open, Joining, Get ready, Check, Done. */
function stepNames(joinName: string): string[] {
  // LOOK508 (RES26 P2): no Runners step; the Review answer is made right after Check.
  return [SCAN_WORDS.stepName, joinName, 'Joining', JW.stepReady, JW.stepCheck, 'Done'];
}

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

/** The value and the top of the Get ready bar: every step counts one; the download counts the share of its bytes. */
function setupBar(setup: MachineSetup): { value: number; max: number } {
  const steps = setup.items.flatMap((i) => i.steps ?? []);
  const share =
    setup.bytes && setup.bytes.total > 0 ? setup.bytes.done / setup.bytes.total : 0;
  const done =
    steps.filter((x) => x.state === 'done').length +
    (steps.some((x) => x.detail && x.state === 'running') ? share : 0);
  return { value: Math.round(done * 100), max: Math.max(1, steps.length) * 100 };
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
    { code: string; join: JoinCode; command: string; steps?: string[] } | undefined
  >(undefined);
  // CRSP827: the controller address the command carries, the addresses to choose from, and the install line for a missing curl.
  const [controllerAddr, setControllerAddr] = useState('');
  const [controllerChoices, setControllerChoices] = useState<string[]>([]);
  const [pm, setPm] = useState<(typeof JW.pmChoices)[number]['value']>('apt');
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [machine, setMachine] = useState<Machine | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const [method, setMethod] = useState<Method>('link');
  const [host, setHost] = useState('');
  const [user, setUser] = useState('');
  const [port, setPort] = useState(22);
  const [identity, setIdentity] = useState('');
  // LOOK421 (N12): the container refused root with a password: the note then offers a key file or a link.
  const [rootRefused, setRootRefused] = useState(false);
  const [progress, setProgress] = useState<Progress>('waiting');
  // LOOK391: the controller found another host key than the scan saw; nothing was sent to the machine.
  const [hostChanged, setHostChanged] = useState(false);
  const [sshError, setSshError] = useState<string | undefined>(undefined);
  const [downloadError, setDownloadError] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<string[]>([]);
  const [thisPc, setThisPc] = useState<ThisPc | undefined>(undefined);
  // CRSP884: the AWS row is on only while AWS is connected; undefined until read, or when this controller has no AWS backend.
  const [awsState, setAwsState] = useState<string | undefined>(undefined);
  const [target, setTarget] = useState<Target>('other');
  // LOOK417 (F5): sub is which pick shows while step is 0: the first one finds the machine, the second signs in .
  const [sub, setSub] = useState(0);
  // LOOK417 (D780, D781): crsp decides what the machine runs and places it; there is no container question and no runner count.
  const containers = true;
  // LOOK508: the Review answer: how many kept runners a Windows or macOS machine gets (undefined: crsp's estimate for the system).
  const [keptAnswer, setKeptAnswer] = useState<KeptAnswer | undefined>(undefined);
  // LOOK389 (D696): the Scanning step of a local machine. `scanSetting` is the permission; `scan` the last result.
  const [scanSetting, setScanSetting] = useState<NetworkScanSetting | undefined>(
    undefined,
  );
  const [scan, setScan] = useState<NetworkScanResult | undefined>(undefined);
  const [scanProblem, setScanProblem] = useState<string | undefined>(undefined);
  const [firewall, setFirewall] = useState(false);
  const [allowing, setAllowing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scanRun_ = useRef(0);
  const [scanPick, setScanPick] = useState('');
  const known = useRef<Set<string>>(new Set());
  const live = useRef(false);
  // LOOK390: the machine the scan or the typed name picked, how to sign in, and the steps after Joining.
  const [arch, setArch] = useState<'x64' | 'arm64'>('x64');
  const [machineName, setMachineName] = useState('');
  const [picked, setPicked] = useState<FoundMachine | undefined>(undefined);
  const [how, setHow] = useState<'password' | 'key'>('password');
  const [password, setPassword] = useState('');
  const [sudoDifferent, setSudoDifferent] = useState(false);
  const [sudoPassword, setSudoPassword] = useState('');
  const [plan, setPlan] = useState<JoinPlan | undefined>(undefined);
  const [link, setLink] = useState<JoinLink | undefined>(undefined);
  const [setup, setSetup] = useState<MachineSetup | undefined>(undefined);
  const [check, setCheck] = useState<MachineCheck | undefined>(undefined);
  const [joinedId, setJoinedId] = useState<string | undefined>(undefined);
  const [stoppedAfterJoin, setStoppedAfterJoin] = useState(false);
  const [rangeText, setRangeText] = useState('');
  const [rangeError, setRangeError] = useState<string | undefined>(undefined);
  const [rangeBusy, setRangeBusy] = useState(false);
  const [addressText, setAddressText] = useState('');
  const [addressError, setAddressError] = useState<string | undefined>(undefined);
  const [looking, setLooking] = useState(false);
  const [extra, setExtra] = useState<FoundMachine[]>([]);
  const [ignored, setIgnored] = useState<FoundMachine[]>([]);
  // CRSP825: the Find tab shown, the machines read as containers at sign-in (kept for this scan session), and the stop line of that sign-in.
  const [findTab, setFindTab] = useState<'join' | 'invalid'>('join');
  const [ruledOut, setRuledOut] = useState<Record<string, true>>({});
  const [containerProblem, setContainerProblem] = useState<string | undefined>(undefined);
  const resuming = useRef(false);
  // LOOK423 (R3-1): a press on "Add another machine" hands the machine to the background tracker; steps of the old machine that are still
  // being awaited see the new generation and stop.
  const gen = useRef(0);
  const embedded = Boolean(onDone);
  const joinRows = useJoinRows(embedded);
  const [actingId, setActingId] = useState<string | undefined>(undefined);
  const [rowProblem, setRowProblem] = useState<string | undefined>(undefined);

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

  useEffect(() => {
    let on = true;
    void unwrap(client.GET('/api/v1/aws/connection'))
      .then((c) => on && setAwsState(c.state))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [client]);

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
        // LOOK417 (F5): the first step is the scan itself: it starts at once, with no Next in front of it.
        void runScan();
      } catch (e) {
        if (!on) return;
        setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
        setPhase('failed');
      }
    })();
    return () => {
      on = false;
    };
    // runScan only sets state and calls the controller; the load runs once.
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

  // LOOK389 (D696): the scan runs on the step itself, behind the wizard's wait state (phase loading, UX-38). It runs only
  // when the owner allowed it in Settings; otherwise the step asks once. LOOK390 (D701): a typed range scans that range.
  const runScan = async (range?: string, again?: boolean) => {
    const mine = ++scanRun_.current;
    setScanProblem(undefined);
    setFirewall(false);
    if (!range) {
      setScanPick('');
      setScan(undefined);
      setExtra([]);
    }
    try {
      const setting = await scanSettingGet(client).catch(() => ({ enabled: false }));
      if (mine !== scanRun_.current) return;
      setScanSetting(setting);
      void ignoredGet(client)
        .then((l) => setIgnored(l.items))
        .catch(() => undefined);
      if (!setting.enabled) return;
      setScanning(true);
      if (range) setRangeBusy(true);
      let r = await scanRunRange(client, range, again);
      setRangeBusy(false);
      if (range) {
        setRangeError(undefined);
        setScanPick('');
        setExtra([]);
      }
      for (;;) {
        if (mine !== scanRun_.current) return;
        setScan(r);
        if (r.state !== 'scanning') break;
        await new Promise((res) => setTimeout(res, SCAN_POLL_MS));
        if (mine !== scanRun_.current) return;
        r = await scanRead(client, r.id);
      }
    } catch (e) {
      setRangeBusy(false);
      if (mine !== scanRun_.current) return;
      if (e instanceof ApiError && e.code === 'bad_range') setRangeError(e.message);
      else if (e instanceof ApiError && e.code === 'firewall') setFirewall(true);
      else
        setScanProblem(
          `${SCAN_WORDS.failed} ${e instanceof Error ? e.message : ''}`.trim(),
        );
    }
    if (mine === scanRun_.current) setScanning(false);
  };
  /** Going on or back from the step stops a scan still running: it ends and the list stays as it was. */
  const endScan = () => {
    scanRun_.current++;
    if (scanning && scan) void scanStop(client, scan.id).catch(() => undefined);
    setScanning(false);
    setRangeBusy(false);
  };
  const allowScan = async () => {
    setAllowing(true);
    try {
      await scanSettingPut(client, true);
    } catch (e) {
      setAllowing(false);
      setScanProblem(
        `${SCAN_WORDS.failed} ${e instanceof Error ? e.message : ''}`.trim(),
      );
      return;
    }
    setAllowing(false);
    await runScan();
  };
  const scanThisRange = () => {
    if (!rangeText.trim()) {
      setRangeError(SCAN_WORDS.rangeEmpty);
      return;
    }
    setRangeError(undefined);
    void runScan(rangeText.trim());
  };
  /** D702: one machine, by its address. A machine that answers is added to the list and picked. */
  const lookAtAddress = async () => {
    if (!addressText.trim()) {
      setAddressError(SCAN_WORDS.addressEmpty);
      return;
    }
    setAddressError(undefined);
    setLooking(true);
    try {
      const f = await scanProbe(client, addressText.trim());
      setExtra((x) => (x.some((y) => y.id === f.id) ? x : [...x, f]));
      setScanPick(f.machine_id ? '' : `found:${f.id}`);
      setAddressText('');
    } catch (e) {
      setAddressError(e instanceof Error ? e.message : SCAN_WORDS.failed);
    }
    setLooking(false);
  };
  /** D709: a found machine the owner does not want listed is remembered; Undo takes it back. */
  const ignoreFound = async (f: FoundMachine) => {
    try {
      const l = await ignoredAdd(client, f);
      setIgnored(l.items);
      setScan((s) => (s ? { ...s, found: s.found.filter((x) => x.id !== f.id) } : s));
      setExtra((x) => x.filter((y) => y.id !== f.id));
      if (scanPick === `found:${f.id}`) setScanPick('');
    } catch (e) {
      setScanProblem(e instanceof Error ? e.message : SCAN_WORDS.failed);
    }
  };
  const unignoreFound = async (f: FoundMachine) => {
    try {
      const l = await ignoredRemove(client, f.id);
      setIgnored(l.items);
      setScan((s) =>
        s && !s.found.some((x) => x.id === f.id) ? { ...s, found: [...s.found, f] } : s,
      );
    } catch (e) {
      setScanProblem(e instanceof Error ? e.message : SCAN_WORDS.failed);
    }
  };
  const foundRows: FoundMachine[] = [
    ...(scan?.found ?? []),
    ...extra.filter((x) => !scan?.found.some((y) => y.id === x.id)),
  ];
  /** What the pick on the Scanning step fills in: a found machine sets the name, system and how it joins (SSH when it is open). */
  const applyFound = (f: FoundMachine | undefined) => {
    setTarget('other');
    setPicked(f);
    setPassword('');
    setSudoPassword('');
    if (f) {
      setOs(f.os);
      setArch(f.arch);
      setMachineName(f.name);
      setHost(f.address);
      setPort(22);
      // D801: on a Proxmox container the user is usually root.
      setUser(f.proxmox === 'container' ? 'root' : '');
      // D705: Windows remote access is information only; a machine with no SSH is opened on that computer.
      setMethod(f.join === 'ssh' ? 'ssh' : 'link');
    } else {
      setMachineName('');
      setHost('');
      setMethod('link');
    }
  };
  /** LOOK417: a press on Pick goes on at once; the pick and Next are one click. */
  const pickFound = (f: FoundMachine) => {
    endScan();
    setScanPick(`found:${f.id}`);
    applyFound(f);
    setContainerProblem(undefined);
    setErrors([]);
    setSub(1);
  };
  const addThisPcNow = () => {
    endScan();
    chooseThisPc();
    void addThisPc();
  };
  const chooseThisPc = () => {
    setTarget('this-pc');
    // The system of this PC, read from the browser that runs on it.
    const sys = navigator.userAgent;
    setOs(/Windows/i.test(sys) ? 'windows' : /Mac/i.test(sys) ? 'macos' : 'linux');
  };

  // LOOK390 (D698): Open on that computer. The wait follows the link until the machine has joined by itself.
  useEffect(() => {
    if (phase !== 'running' || method !== 'link' || !link || step !== 3) return;
    const g = gen.current;
    const timer = setInterval(() => {
      void joinLinkRead(client, link.id)
        .then((l) => {
          if (!live.current || g !== gen.current) return;
          setLink(l);
          setProgress(l.progress);
          if (l.state === 'joined') {
            live.current = false;
            afterJoin(l.machine_id);
          } else if (Date.parse(l.expires_at) < Date.now()) {
            live.current = false;
            setProblem('The link ran out before the machine joined.');
            setStep(4);
            setPhase('failed');
          }
        })
        .catch(() => undefined);
    }, TIMING.joinPollMs);
    return () => clearInterval(timer);
    // afterJoin only sets state and starts the setup call.
  }, [phase, method, link, step, client]);

  // LOOK390 (D706): Get ready. Installing and restarting are read until the machine answers; the wizard then goes on by
  // itself (Check). Nothing here restarts the machine unless Restart now is pressed.
  const toSetupPhase = (s: MachineSetup): WizardPhase =>
    s.phase === 'installing' || s.phase === 'restarting' ? 'running' : 'ready-to-review';
  useEffect(() => {
    if (
      step !== 5 ||
      !setup ||
      (setup.phase !== 'installing' && setup.phase !== 'restarting')
    )
      return;
    const g = gen.current;
    const timer = setInterval(() => {
      void setupRead(client, setup.id)
        .then((s) => {
          if (g !== gen.current) return;
          setSetup(s);
          setPhase(toSetupPhase(s));
          if (s.phase === 'ready' && resuming.current) {
            resuming.current = false;
            void startCheck(s.machine_name);
          }
        })
        .catch(() => undefined);
    }, TIMING.dependencyPollMs);
    return () => clearInterval(timer);
  }, [step, setup, client]);

  // LOOK390 (D707): Check. The self-test and the real GitHub job are read until both end; Done waits for them.
  useEffect(() => {
    if (step !== 6 || phase !== 'running' || !check || check.state !== 'running') return;
    const g = gen.current;
    const timer = setInterval(() => {
      void checkRead(client, check.id)
        .then((c) => {
          if (g !== gen.current) return;
          setCheck(c);
          if (c.state === 'passed') {
            toRunners();
          } else if (c.state === 'failed') setPhase('ready-to-review');
        })
        .catch(() => undefined);
    }, TIMING.dependencyPollMs);
    return () => clearInterval(timer);
  }, [step, phase, check, client]);

  // Joining: make the one-time code, then wait for the agent. The code never goes in a URL (R6.4).
  // Over SSH the controller runs the command itself; the key text is sent once and dropped here (RES3).
  const startJoining = async (change?: { controller?: string; pm?: typeof pm }) => {
    const g = gen.current;
    setStep(3);
    setPhase('running');
    setProgress('waiting');
    setSshError(undefined);
    setHostChanged(false);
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
      if (method === 'link') {
        // D698: a short link on the console address. The page there gives the installer; this page waits for the machine.
        const made = await joinLinkMake(client, { name: nameOf, os });
        if (g !== gen.current) return;
        setLink(made);
        return;
      }
      if (method === 'ssh') {
        // D697: the password is sent once, held in this tab's memory only until then, and dropped. It is never stored.
        const join = await joinSsh(client, {
          os,
          host: host.trim(),
          port,
          user: user.trim(),
          ...(how === 'password'
            ? {
                password,
                ...(sudoDifferent && os !== 'windows'
                  ? { sudo_password: sudoPassword }
                  : {}),
              }
            : { identity }),
          // The key the scan saw: the controller compares it before it sends anything (LOOK391).
          ...(picked?.ssh_print ? { host_fingerprint: picked.ssh_print } : {}),
        });
        setIdentity('');
        setPassword('');
        setSudoPassword('');
        setCreated({ code: '', join, command: '' });
        const next = new URLSearchParams(params);
        next.set('join', join.id);
        setParams(next, { replace: true });
        return;
      }
      // CRSP827: the controller's address on the subnet of this machine, unless the owner chose one.
      const target = (picked?.address ?? host).trim();
      const chosen = change?.controller ?? controllerAddr;
      const made = await unwrap(
        client.POST('/api/v1/join-codes', {
          body: {
            ttl_minutes: TTL_MINUTES,
            ...(target ? { target_address: target } : {}),
            ...(chosen ? { controller_address: chosen } : {}),
            package_manager: change?.pm ?? pm,
          },
        }),
      );
      if (g !== gen.current) return;
      const item = made.commands.items.find((c) => c.os === os);
      setControllerAddr(made.commands.controller_address);
      setControllerChoices(made.commands.addresses ?? [made.commands.controller_address]);
      setCreated({
        code: made.code,
        join: made.join_code,
        command: item?.command ?? command ?? '',
        ...(item?.steps ? { steps: item.steps } : {}),
      });
      const next = new URLSearchParams(params);
      next.set('join', made.join_code.id);
      setParams(next, { replace: true });
    } catch (e) {
      live.current = false;
      if (e instanceof ApiError && e.code === 'host_key_changed') {
        // Another key than the scan saw: stop. Nothing was sent, and the only way on is a new scan.
        setHostChanged(true);
        setStep(0);
        setSub(1);
        setPhase('first-run');
        return;
      }
      if (
        method === 'download' &&
        e instanceof ApiError &&
        (e.status < 500 || e.status === 501)
      ) {
        setDownloadError(e.message);
        setStep(0);
        setSub(1);
        setPhase('first-run');
        return;
      }
      if (
        method === 'ssh' &&
        e instanceof ApiError &&
        e.code === 'machine_is_container'
      ) {
        // CRSP825: the machine type is read at sign-in, before anything is installed. A container stops here and is ruled out at Find.
        const at = picked;
        if (at) setRuledOut((r) => ({ ...r, [at.id]: true }));
        setContainerProblem(SCAN_WORDS.containerStopped(picked?.address ?? host.trim()));
        setSshError(undefined);
        setStep(0);
        setSub(1);
        setPhase('first-run');
        return;
      }
      if (method === 'ssh' && e instanceof ApiError && e.status < 500) {
        setRootRefused(e.code === 'root_password_refused');
        setSshError(e.message);
        setStep(0);
        setSub(1);
        setPhase('first-run');
        return;
      }
      setProblem(e instanceof Error ? e.message : 'Could not make a join code.');
      setStep(4);
      setPhase('failed');
    }
  };

  /** The name the machine has in the pool: the scan's, or the one typed. */
  const nameOf = picked?.name || machineName.trim() || host.trim() || 'the machine';
  /** The agent has joined. A local machine goes on to Get ready (D706); This PC ends here. */
  const afterJoin = (machineId: string | undefined) => {
    setJoinedId(machineId);
    if (target !== 'other') {
      void finish(
        {
          id: '',
          state: 'joined',
          created_at: '',
          expires_at: '',
          ...(machineId ? { machine_id: machineId } : {}),
        },
        false,
      ).then(() => {
        if (onDone) onDone(undefined);
      });
      return;
    }
    void startSetup();
  };
  const failAfterJoin = (e: unknown) => {
    resuming.current = false;
    setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
    setStep(4);
    setPhase('failed');
  };
  const startSetup = async () => {
    const g = gen.current;
    setStep(5);
    setPhase('loading');
    try {
      const s = await setupMake(client, {
        name: nameOf,
        os,
        containers,
        install_docker: true,
        ...(picked?.proxmox === 'container' || picked?.proxmox === 'vm'
          ? { proxmox: picked.proxmox }
          : {}),
      });
      // The person added another machine meanwhile: the tracker has this one.
      if (g !== gen.current) return;
      if (s.phase === 'asking' && s.items.length > 0) {
        // LOOK417 (F5): the admin rights list was shown before Connect, so crsp goes on by itself; only a restart asks again.
        resuming.current = true;
        const run = await setupAct(client, s.id, 'install');
        if (g !== gen.current) return;
        setSetup(run);
        setPhase(toSetupPhase(run));
      } else if (s.phase === 'ready') {
        setSetup(s);
        void startCheck(s.machine_name);
      } else {
        setSetup(s);
        setPhase(toSetupPhase(s));
      }
    } catch (e) {
      failAfterJoin(e);
    }
  };
  const setupDo = async (act: SetupAction) => {
    if (!setup) return;
    const g = gen.current;
    try {
      // After an install or a restart the wizard goes on by itself when the machine is ready (D706).
      resuming.current = act === 'install' || act === 'restart_now' || act === 'retry';
      const s = await setupAct(client, setup.id, act);
      if (g !== gen.current) return;
      setSetup(s);
      setPhase(toSetupPhase(s));
    } catch (e) {
      failAfterJoin(e);
    }
  };
  const startCheck = async (name = nameOf) => {
    const g = gen.current;
    setStep(6);
    setPhase('running');
    setCheck(undefined);
    try {
      const made = await checkMake(client, { name, os });
      if (g !== gen.current) return;
      setCheck(made);
    } catch (e) {
      failAfterJoin(e);
    }
  };
  const retryCheck = async () => {
    if (!check) return;
    const g = gen.current;
    setPhase('running');
    try {
      const again = await checkRetry(client, check.id);
      if (g !== gen.current) return;
      setCheck(again);
    } catch (e) {
      failAfterJoin(e);
    }
  };
  /** LOOK461 (D821): the self-test and the GitHub job passed: crsp suggests the machine's runners and waits for the person. */
  const toRunners = () => {
    if (!joinedId) {
      void completeLocal();
      return;
    }
    setStep(7);
    setPhase('ready-to-review');
  };
  /** Both the self-test and the GitHub job passed and the runners are made (or there is nothing to make): Done. */
  const completeLocal = async () => {
    await finish(
      {
        id: '',
        state: 'joined',
        created_at: '',
        expires_at: '',
        ...(joinedId ? { machine_id: joinedId } : {}),
      },
      false,
    );
    if (onDone) onDone(undefined);
  };

  // LOOK508 (RES26 P2): the Review answer is made here, right after Check, with no step of its own. The count is clamped to what the measured
  // share holds, and Done says so when fewer fit than were asked for.
  const proposalFor = step === 7 ? joinedId : undefined;
  const proposal = useLoad(
    (signal) =>
      proposalFor
        ? modelGet<RunnerProposalData>(client, proposalPath(proposalFor), signal)
        : Promise.resolve(undefined as RunnerProposalData | undefined),
    [proposalFor],
  );
  const proposalData =
    proposal.result.state === 'ready' ? proposal.result.data : undefined;
  const [madeText, setMadeText] = useState<string | undefined>(undefined);
  const autoMade = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (step !== 7 || !joinedId || !proposalData || autoMade.current === joinedId) return;
    autoMade.current = joinedId;
    const g = gen.current;
    const asked = keptAnswer ?? keptEstimate(os);
    let fit: string | undefined;
    const lines = Object.fromEntries(
      proposalData.lines
        .filter((l) => l.available)
        .map((l) => {
          if (l.kind !== 'persistent' || l.system !== os)
            return [l.id, { ...l.suggested }];
          const count = Math.min(asked.count, countLimit(l, proposalData.budget));
          if (count < asked.count) fit = PW.doneFit(asked.count, count, OS_LABEL[os]);
          const size = sizeReason(asked.size, proposalData.budget)
            ? l.suggested.size
            : asked.size;
          return [l.id, { count, size, cap: '' as const }];
        }),
    );
    void modelPost<RunnerProposalData>(client, `${proposalPath(joinedId)}/make`, {
      lines,
    })
      .then((res) => {
        if (g !== gen.current) return;
        setMadeText(`${madeSummary(res, undefined)}${fit ? `. ${fit}` : ''}`);
        void completeLocal();
      })
      .catch(failAfterJoin);
  }, [step, joinedId, proposalData]);

  useEffect(() => {
    if (phase !== 'running' || !created) return;
    const id = created.join.id;
    const timer = setInterval(() => {
      void unwrap(
        client.GET('/api/v1/join-codes/{joinCodeId}', {
          params: { path: { joinCodeId: id } },
        }),
      )
        .then((join) => {
          if (!live.current) return;
          setProgress(progressOf(join));
          if (join.state === 'joined' && progressOf(join) === 'ready') {
            live.current = false;
            afterJoin(join.machine_id);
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
    if (step >= 5) {
      // The machine already joined: stopping leaves its setup or check as it is.
      live.current = false;
      resuming.current = false;
      setStoppedAfterJoin(true);
      setStep(4);
      setPhase('stopped');
      return;
    }
    if (!created) {
      // Add this PC and an open link have no join code to withdraw: stopping ends the wait.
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
    gen.current++;
    const next = new URLSearchParams(params);
    next.delete('join');
    setParams(next, { replace: true });
    setCreated(undefined);
    setCommand(undefined);
    setMachine(undefined);
    setProblem(undefined);
    setProgress('waiting');
    setHostChanged(false);
    setSshError(undefined);
    setDownloadError(undefined);
    setFileName(undefined);
    setIdentity('');
    setPassword('');
    setSudoPassword('');
    setSudoDifferent(false);
    setPlan(undefined);
    setLink(undefined);
    setSetup(undefined);
    setCheck(undefined);
    setJoinedId(undefined);
    setStoppedAfterJoin(false);
    setPicked(undefined);
    setMachineName('');
    setMethod('link');
    setExtra([]);
    live.current = false;
    resuming.current = false;
    setStep(0);
    setSub(0);
    setScan(undefined);
    setScanPick('');
    setTarget('other');
    setControllerAddr('');
    setControllerChoices([]);
    setPhase('first-run');
    // The PC may have joined since the page opened; the scan starts again at once (its permission is remembered).
    void unwrap(client.GET('/api/v1/this-pc'))
      .then(setThisPc)
      .catch(() => undefined);
    void runScan();
  };

  // LOOK391: back to the scan after the host key changed; the machine is looked for again.
  const rescan = () => {
    setHostChanged(false);
    setStep(0);
    setSub(kinds.indexOf('scan'));
    setPhase('first-run');
    void runScan();
  };

  const next = async () => {
    if (kind === 'scan') {
      endScan();
      // A pick from the list goes on by itself (pickFound); this Next is for the typed address and the link.
      applyFound(foundRows.find((x) => `found:${x.id}` === scanPick));
      setErrors([]);
      setSub(sub + 1);
      return;
    }
    // Sign in or Open on that computer: check the values, then join (the facts of the old Review are on this step).
    const problems: string[] = [];
    if (usingSsh) {
      if (!host.trim()) problems.push(JW.problemHost);
      if (!user.trim()) problems.push(JW.problemUser);
      if (how === 'password' && !password) problems.push(JW.problemPassword);
      if (how === 'password' && sudoDifferent && os !== 'windows' && !sudoPassword)
        problems.push(JW.problemSudo);
      if (how === 'key' && !identity.trim()) problems.push(JW.problemKey);
    } else if (method === 'link' && !nameOf.trim()) problems.push(JW.problemName);
    setErrors(problems);
    if (problems.length) return;
    await startJoining();
  };
  const usingSsh = method === 'ssh';
  const kinds: ('scan' | 'join')[] = ['scan', 'join'];
  const kind = kinds[sub] ?? 'scan';
  const addingThisPc = target === 'this-pc';
  // This PC asks nothing: its step reads as done. The row keeps its six steps whatever is picked (LOOK417).
  const joinName = usingSsh || addingThisPc ? JW.stepSignIn : JW.stepOpen;
  const names = stepNames(joinName);
  // The page keeps one internal step list (picks, Config, Review, Joining, Done, Get ready, Check); the shared wizard shows
  // only the steps that apply to the picks, and this maps the internal step to its place in that list by its name.
  // LOOK389/390: the picks, in order. Scanning is only for a Local machine; Sign in or Open on that computer follows it.
  const pickName = { scan: SCAN_WORDS.stepName, join: joinName }[kind];
  const stepName: Record<number, string> = {
    3: 'Joining',
    4: 'Done',
    5: JW.stepReady,
    6: JW.stepCheck,
    // LOOK508: the runners are made by crsp from the Review answer, right after Check: no step of their own.
    7: JW.stepCheck,
  };
  const shown = Math.max(
    0,
    names.indexOf(step === 0 ? pickName : (stepName[step] ?? 'Done')),
  );
  // LOOK417 (F6): the facts of the old Review sit in the sign-in step; the plan (what crsp does with admin rights) is read when it shows.
  useEffect(() => {
    if (step !== 0 || kind !== 'join') return;
    let on = true;
    void joinPlan(client, os, arch)
      .then((p) => {
        if (on) setPlan(p);
      })
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [step, kind, os, arch, client]);
  const thisPcOs: OS = /Windows/i.test(navigator.userAgent)
    ? 'windows'
    : /Mac/i.test(navigator.userAgent)
      ? 'macos'
      : 'linux';
  let body;
  if (step === 0 && kind === 'scan') {
    const pool = SCAN_WORDS;
    // Found machines are a table (name, address, system, how it can join) with one Pick button on each row; the other
    // ways are a short choice list under it. One pick at a time: choosing in one clears the other.
    const foundPicked = scanPick.startsWith('found:');
    const noSource = scan?.source.kind === 'none';
    const choices = [
      {
        value: 'address',
        label: pool.address,
        description: pool.addressHelp,
        extra: (
          <Stack>
            <TextField
              label={pool.addressLabel}
              value={addressText}
              onChange={setAddressText}
              error={addressError}
            />
            <Cluster>
              <Button
                onPress={() => void lookAtAddress()}
                busy={looking}
                busyLabel={pool.addressBusy}
              >
                {pool.addressLook}
              </Button>
            </Cluster>
          </Stack>
        ),
      },
      { value: 'manual', label: pool.manual, description: pool.manualHelp },
    ];
    // LOOK417 (F5): This PC (only while it is not in the pool) is a row of the list; the AWS machine row follows the found machines.
    const thisPcRow: FoundMachine[] =
      thisPc?.can_add && !noSource
        ? [
            {
              id: 'this-pc',
              name: pool.thisPc,
              address: pool.thisPcAddress,
              os: thisPcOs,
              arch: 'x64',
              join: 'this-pc',
            },
          ]
        : [];
    // The AWS machine row, last, once the scan answered: its Pick opens the Add an AWS machine page while AWS is connected, and is off with the reason otherwise (CRSP884).
    const cloudRow: FoundMachine[] =
      scanSetting !== undefined && !scanning
        ? [
            {
              id: 'cloud',
              name: pool.cloudName,
              address: pool.cloudAddress,
              os: 'linux',
              arch: 'x64',
              join: 'cloud_machine',
            },
          ]
        : [];
    const listRows: FoundMachine[] = [...thisPcRow, ...foundRows, ...cloudRow];
    // CRSP825: what rules a machine out: the scan's ruling (a Proxmox host, a router or access point, a machine of the pool), or a
    // container found at sign-in.
    const ruling = (f: FoundMachine) => SCAN_WORDS.ruling(f, Boolean(ruledOut[f.id]));
    const canJoinRows = foundRows.filter((f) => !ruling(f));
    const notValidRows = foundRows.filter((f) => ruling(f));
    const findColumns = [
      { id: 'name', header: 'Name', cell: (f: FoundMachine) => f.name },
      { id: 'address', header: 'Address', cell: (f: FoundMachine) => f.address },
      {
        id: 'system',
        header: 'System',
        cell: (f: FoundMachine) =>
          f.join === 'cloud_machine'
            ? pool.cloudSystem
            : f.join === 'this-pc'
              ? OS_LABEL[f.os]
              : `${OS_LABEL[f.os]} ${f.arch}`,
      },
      {
        id: 'join',
        header: 'How it can join',
        cell: (f: FoundMachine) => pool.joinOf(f),
        wrap: true as const,
      },
    ];
    const sourceLine = !scan
      ? null
      : scan.source.kind === 'controller'
        ? pool.sourceController
        : scan.source.kind === 'machine'
          ? pool.sourceMachine(scan.source.name ?? '', scan.network)
          : null;
    body = (
      <Stack>
        {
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
                    <LinkButton to="/settings/scan-network">
                      {pool.openSetting}
                    </LinkButton>
                  </Cluster>
                }
              >
                {pool.allowLine}
              </Message>
            ) : null}
            {firewall ? (
              <Message
                tone="needs-you"
                action={
                  <Button onPress={() => void runScan(undefined, true)}>
                    {pool.rescan}
                  </Button>
                }
              >
                {pool.firewall}
              </Message>
            ) : null}
            {scanProblem ? <Message tone="problem">{scanProblem}</Message> : null}
            {noSource && scan ? (
              <Message tone="needs-you" dismissible={false}>
                {pool.noSource(scan.network)}
              </Message>
            ) : null}
            {scan && scan.state === 'done' && !noSource && foundRows.length === 0 ? (
              <Message tone="note">{pool.empty}</Message>
            ) : null}
            {scanning ? (
              <Stack gap="tight">
                <Text>
                  {pool.progress(
                    scan?.scanned ?? 0,
                    scan?.total ?? 254,
                    foundRows.length,
                  )}
                </Text>
                <Progress
                  label={pool.scanning}
                  value={scan?.scanned ?? 0}
                  max={scan?.total ?? 254}
                />
              </Stack>
            ) : scan && scan.state === 'done' && !noSource ? (
              <Text>{pool.finished(scan.total, scan.found.length)}</Text>
            ) : null}
            {sourceLine ? <Text>{sourceLine}</Text> : null}
            {/* LOOK423 (R3-3): two or more Proxmox guests: their settings are set in one visit to Proxmox, before any Pick. */}
            {foundRows.filter(
              (f) => (f.proxmox === 'container' || f.proxmox === 'vm') && !f.machine_id,
            ).length >= 2 ? (
              <Message tone="note" dismissible={false}>
                {pool.proxmoxFirst}
              </Message>
            ) : null}
            {/* CRSP825 (LOOK507): two tabs. Can join lists the machines crsp can use, each with Pick; Found but not valid says why a
                machine cannot be used, and what crsp saw. No Pick and no override there. */}
            {foundRows.length + listRows.length > 0 ? (
              <Stack>
                <Segmented
                  label={pool.tabsLabel}
                  allLabel={null}
                  options={[
                    {
                      value: 'join',
                      label: `${pool.tabJoin} ${canJoinRows.length + thisPcRow.length}`,
                    },
                    {
                      value: 'invalid',
                      label: `${pool.tabInvalid} ${notValidRows.length}`,
                    },
                  ]}
                  value={findTab}
                  onChange={(v) => setFindTab(v === 'invalid' ? 'invalid' : 'join')}
                />
                {findTab === 'join' ? (
                  <Stack>
                    <Text>{pool.joinHint}</Text>
                    {canJoinRows.length + thisPcRow.length > 0 ? (
                      <Table
                        caption={pool.found}
                        columns={findColumns}
                        rows={[...thisPcRow, ...canJoinRows]}
                        rowKey={(f: FoundMachine) => f.id}
                        rowLabel={(f: FoundMachine) => f.name}
                        fold="lines"
                        {...(foundPicked ? { current: scanPick.slice(6) } : {})}
                        action={{
                          label: 'Pick',
                          name: (f: FoundMachine) => f.name,
                          press: (f: FoundMachine) =>
                            f.join === 'this-pc'
                              ? { label: pool.addThisPc, onPress: addThisPcNow }
                              : {
                                  label: 'Pick',
                                  onPress: () => pickFound(f),
                                  then: {
                                    label: pool.ignore,
                                    onPress: () => void ignoreFound(f),
                                  },
                                },
                        }}
                      />
                    ) : (
                      <Message tone="note" dismissible={false}>
                        {pool.joinEmpty}
                      </Message>
                    )}
                  </Stack>
                ) : notValidRows.length > 0 ? (
                  <Table
                    caption={pool.notValidCaption}
                    columns={[
                      ...findColumns.slice(0, 3),
                      {
                        id: 'why',
                        header: pool.whyHeader,
                        cell: (f: FoundMachine) => {
                          const r = ruling(f);
                          return r ? `${r.why} crsp saw: ${r.seen}.` : '';
                        },
                        wrap: true as const,
                      },
                    ]}
                    rows={notValidRows}
                    rowKey={(f: FoundMachine) => f.id}
                    rowLabel={(f: FoundMachine) => f.name}
                    fold="lines"
                  />
                ) : (
                  <Message tone="note" dismissible={false}>
                    {pool.notValidEmpty}
                  </Message>
                )}
                {cloudRow.length > 0 ? (
                  <Table
                    caption={pool.otherWay}
                    columns={findColumns}
                    rows={cloudRow}
                    rowKey={(f: FoundMachine) => f.id}
                    rowLabel={(f: FoundMachine) => f.name}
                    fold="lines"
                    action={{
                      label: 'Pick',
                      name: (f: FoundMachine) => f.name,
                      press: () =>
                        awsState === 'connected' || awsState === 'expiring'
                          ? {
                              onPress: () => void navigate('/pool/machines/add/aws'),
                            }
                          : {
                              onPress: () => undefined,
                              disabled: true,
                              reason:
                                awsState === undefined
                                  ? pool.cloudUnavailable
                                  : pool.cloudNotConnected,
                            },
                    }}
                  />
                ) : null}
              </Stack>
            ) : null}
            {scan && scan.skipped > 0 ? <Text>{pool.skipped(scan.skipped)}</Text> : null}
            {ignored.length > 0 ? (
              <MoreSection title={pool.ignoredLine(ignored.length)}>
                <Table
                  caption={pool.ignoredCaption}
                  columns={[
                    { id: 'name', header: 'Name', cell: (f: FoundMachine) => f.name },
                    {
                      id: 'address',
                      header: 'Address',
                      cell: (f: FoundMachine) => f.address,
                    },
                  ]}
                  rows={ignored}
                  rowKey={(f: FoundMachine) => f.id}
                  rowLabel={(f: FoundMachine) => f.name}
                  action={{
                    label: pool.undo,
                    name: (f: FoundMachine) => f.name,
                    press: (f: FoundMachine) => ({
                      onPress: () => void unignoreFound(f),
                    }),
                  }}
                />
              </MoreSection>
            ) : null}
            <ChoiceField
              label={listRows.length > 0 ? 'Or add it another way' : 'Add it this way'}
              value={foundPicked ? '' : scanPick}
              onChange={setScanPick}
              choices={choices}
            />
            {scanSetting?.enabled ? (
              <Cluster>
                <Button
                  onPress={() => {
                    endScan();
                    void runScan(undefined, true);
                  }}
                >
                  {pool.rescan}
                </Button>
              </Cluster>
            ) : null}
            {scanSetting?.enabled ? (
              <MoreSection title={pool.rangeFold}>
                <Stack>
                  <TextField
                    label={pool.rangeLabel}
                    help={pool.rangeHelp}
                    value={rangeText}
                    onChange={setRangeText}
                    error={rangeError}
                  />
                  <Cluster>
                    <Button
                      onPress={scanThisRange}
                      busy={rangeBusy}
                      busyLabel={pool.rangeBusy}
                    >
                      {pool.rangeScan}
                    </Button>
                  </Cluster>
                </Stack>
              </MoreSection>
            ) : null}
          </>
        }
      </Stack>
    );
  } else if (step === 0 && kind === 'join') {
    const ways = (
      <WaysFold
        value={method}
        onChange={(v) => {
          setErrors([]);
          setSshError(undefined);
          setRootRefused(false);
          setMethod(v);
        }}
        ssh={picked?.join === 'ssh'}
      />
    );
    // LOOK417 (F6): the facts the old Review showed, and what crsp does with admin rights, sit under the sign-in fields.
    const joinNote = hostChanged
      ? JW.hostKeyChanged(nameOf)
      : containerProblem
        ? containerProblem
        : sshError
          ? JW.failedSsh(sshError)
          : downloadError
            ? `Could not make the installer. ${downloadError}`
            : undefined;
    const review = (
      <JoinReview
        name={nameOf}
        address={picked?.address ?? (usingSsh ? host : undefined)}
        os={os}
        arch={arch}
        way={
          usingSsh
            ? JW.howSsh(user, host)
            : method === 'link'
              ? JW.howLink
              : method === 'download'
                ? JW.howInstaller
                : JW.howCommand
        }
        plan={plan}
        kept={keptAnswer ?? keptEstimate(os)}
        onKept={setKeptAnswer}
      />
    );
    const tail = (
      <Stack>
        {usingSsh && picked?.ssh_print && !hostChanged ? (
          <Text>{JW.hostKeyChecked}</Text>
        ) : null}
        {review}
        {ways}
      </Stack>
    );
    body = usingSsh ? (
      <SignInBody
        host={host}
        onHost={setHost}
        user={user}
        onUser={setUser}
        how={how}
        onHow={setHow}
        password={password}
        onPassword={setPassword}
        sudoDifferent={sudoDifferent}
        onSudoDifferent={setSudoDifferent}
        sudoPassword={sudoPassword}
        onSudoPassword={setSudoPassword}
        port={port}
        onPort={setPort}
        identity={identity}
        onIdentity={setIdentity}
        os={os}
        proxmoxContainer={picked?.proxmox === 'container'}
        errors={errors}
        note={joinNote}
        {...(rootRefused && !hostChanged
          ? {
              rootRefused: {
                onKey: () => {
                  setRootRefused(false);
                  setSshError(undefined);
                  setHow('key');
                },
                onLink: () => {
                  setRootRefused(false);
                  setSshError(undefined);
                  setErrors([]);
                  setMethod('link');
                },
              },
            }
          : {})}
        ways={tail}
      />
    ) : (
      <OpenBody
        name={machineName}
        onName={setMachineName}
        nameFixed={Boolean(picked)}
        os={os}
        onOs={(v) => {
          setOs(v);
          setArch(v === 'macos' ? 'arm64' : 'x64');
        }}
        osFixed={Boolean(picked)}
        systemNote={systemNote(os)}
        errors={errors}
        note={joinNote}
        ways={tail}
      />
    );
  } else if (step === 3 && addingThisPc) {
    body = (
      <Stack>
        <Text>This PC joins the pool within a minute.</Text>
        <ProgressSteps at={progress} />
      </Stack>
    );
  } else if (step === 3 && method === 'link') {
    body = <LinkWait link={link} progressRows={<ProgressSteps at={progress} />} />;
  } else if (step === 3) {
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
                {controllerChoices.length > 0 ? (
                  <ChoiceField
                    label={JW.addressLabel}
                    help={JW.addressHelp}
                    value={controllerAddr}
                    choices={controllerChoices.map((a) => ({ value: a, label: a }))}
                    onChange={(v) => {
                      setControllerAddr(v);
                      void startJoining({ controller: v });
                    }}
                  />
                ) : null}
                {created.steps ? (
                  <MoreSection title={JW.stepsTitle}>
                    <Stack>
                      <Text>{JW.stepsLead}</Text>
                      {created.steps.map((text, i) => (
                        <CodeBlock
                          key={i}
                          label={JW.stepLabels[i] ?? `Step ${i + 1}`}
                          text={text}
                        />
                      ))}
                      <ChoiceField
                        label={JW.pmLabel}
                        help={JW.pmHelp}
                        value={pm}
                        choices={JW.pmChoices.map((c) => ({ ...c }))}
                        onChange={(v) => {
                          const next =
                            JW.pmChoices.find((c) => c.value === v)?.value ?? 'apt';
                          setPm(next);
                          void startJoining({ pm: next });
                        }}
                      />
                    </Stack>
                  </MoreSection>
                ) : null}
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
            <Facts items={[{ name: 'Join code', value: JW.codeLasts }]} />
          </>
        ) : (
          <Text>Making the join code.</Text>
        )}
      </Stack>
    );
  } else if (step === 5 && setup) {
    body = (
      <ReadyBody
        setup={setup}
        onNotNow={() => void setupDo('skip')}
        onLater={() => void setupDo('later')}
        onRetry={() => void setupDo('retry')}
      />
    );
  } else if (step === 7) {
    // LOOK508: crsp makes the runners from the Review answer; this is the moment between Check and Done.
    body = <Text>{PW.makingFromReview(nameOf)}</Text>;
  } else if (step === 6) {
    body = (
      <Stack>
        <Text>{JW.checkLead}</Text>
        {check ? <Text>{JW.checkJobWhy(check.job.repo)}</Text> : null}
        {check &&
        check.rows.some((r) => r.name === JW.checkReal && r.status !== 'later') ? (
          <Cluster>
            <LinkButton to={check.job.to}>{JW.checkJobLink}</LinkButton>
          </Cluster>
        ) : null}
        {check?.state === 'failed' ? (
          <Message tone="problem" dismissible={false}>
            {JW.checkFailed(check.problem ?? '')}
          </Message>
        ) : null}
      </Stack>
    );
  } else {
    body =
      phase === 'failed' ? (
        <Message tone="problem">
          {step === 4 && joinedId !== undefined
            ? `The machine joined the pool, but the setup stopped. ${problem ?? ''}`
            : `The machine did not join. ${problem ?? ''} Try again to make a new join code.`}
        </Message>
      ) : phase === 'stopped' ? (
        <Message tone="note">
          {stoppedAfterJoin ? (
            JW.stoppedAfterJoin
          ) : (
            <>
              Stopped.{' '}
              {addingThisPc
                ? 'No machine joined.'
                : method === 'link'
                  ? 'The link is withdrawn and no machine joined.'
                  : 'The join code is withdrawn and no machine joined.'}{' '}
              Start again to try once more.
            </>
          )}
        </Message>
      ) : (
        <Stack>
          <Message tone="done">
            {check?.state === 'passed'
              ? JW.doneChecked(nameOf)
              : 'The machine joined the pool.'}
          </Message>
          {/* LOOK376: the machine first, in the compact facts the machine page uses; then what it can run. */}
          {machine ? (
            <InlineFacts
              items={[
                { name: 'Name', value: machine.name },
                { name: 'System', value: `${OS_LABEL[machine.os]} ${machine.arch}` },
                { name: 'CPU', value: machine.facts?.cpu_model ?? 'not reported' },
                {
                  name: 'Memory',
                  // LOOK372 (D646): the same GB as the CI budget below.
                  value: machine.facts?.memory_bytes
                    ? `${shareTotals(machine).gb} GB`
                    : 'not reported',
                },
                ...(() => {
                  // LOOK421 (N10): only what crsp installed is listed (the Proxmox setting check is a check, not an install).
                  const made = (setup?.items ?? []).filter(
                    (i) =>
                      (i.steps?.length ?? 0) > 0 &&
                      i.state === 'ready' &&
                      i.id !== 'runner' &&
                      i.id !== 'proxmox',
                  );
                  const checked = (setup?.items ?? []).some(
                    (i) => i.id === 'proxmox' && i.state === 'ready',
                  );
                  return [
                    ...(made.length > 0
                      ? [
                          {
                            name: JW.doneSetBy,
                            value: JW.doneInstalled(
                              made
                                .map(
                                  (i) => (i.from ?? i.name).split(' from ')[0] ?? i.name,
                                )
                                .join(', '),
                            ),
                          },
                        ]
                      : []),
                    ...(checked
                      ? [
                          {
                            name: JW.doneChecklabel,
                            value:
                              machine.os === 'windows'
                                ? JW.doneCheckedVm
                                : JW.doneCheckedContainer,
                          },
                        ]
                      : []),
                  ];
                })(),
                // LOOK417 (F3, D780): what it runs, as a fact; the share is an estimate until the machine has been measured.
                // LOOK508: what crsp made from the Review answer.
                ...(target === 'other' && !addingThisPc
                  ? [{ name: PW.doneMade, value: madeText ?? PW.doneNone }]
                  : []),
                { name: JW.doneRuns, value: JW.runsOf(machine.os) },
                {
                  name: JW.doneShare,
                  value: machine.facts?.memory_bytes
                    ? `${JW.doneShareValue(shareText(machine))}. ${JW.doneShareHelp}`
                    : 'not reported',
                },
              ]}
            />
          ) : (
            <Facts items={[{ name: 'Machines joined', value: '1' }]} />
          )}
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
        </Stack>
      );
  }

  // LOOK423 (R3-1, D807): inside first run the machines go on joining in the background, in the controller. This table lists every machine
  // of the pool with its state, from the one machine list; a machine that needs the person has its own button. The machine this wizard
  // holds shows its own words while the wizard follows it (before the list has it, a row stands in for it).
  const activeInfo = ():
    { detail: string; need?: JoinTableAction; onAct?: () => void } | undefined => {
    if (
      !embedded ||
      target !== 'other' ||
      step < 3 ||
      step > 7 ||
      phase === 'stopped' ||
      phase === 'failed'
    )
      return undefined;
    if (step === 3)
      return link && link.state !== 'joined'
        ? {
            detail: JW.rowOpenLink(nameOf, link.url),
            need: 'copy_link',
            onAct: () => void copyText(link.url),
          }
        : { detail: JW.rowJoining(nameOf) };
    if (step === 5 && setup) {
      if (setup.phase === 'failed') {
        const f = setup.items.find((i) => i.failure)?.failure;
        return {
          detail: f ? JW.itemFailed(f.step, f.reason) : JW.rowSetupFailed,
          need: f?.setting ? 'check_again' : 'try_again',
          onAct: () => void setupDo('retry'),
        };
      }
      if (
        setup.phase === 'needs_restart' ||
        setup.phase === 'later' ||
        setup.phase === 'skipped'
      )
        return {
          detail: JW.restartNeeded(nameOf),
          need: 'restart_now',
          onAct: () => void setupDo('restart_now'),
        };
      return {
        detail:
          setup.phase === 'restarting' ? JW.restarting(nameOf) : JW.installing(nameOf),
      };
    }
    if (step === 6 && check?.state === 'failed')
      return {
        detail: JW.checkFailed(check.problem ?? ''),
        need: 'check_again',
        onAct: () => void retryCheck(),
      };
    if (step === 6) return { detail: JW.checkRunning(nameOf) };
    if (step === 7) return { detail: PW.makingFromReview(nameOf) };
    return undefined;
  };
  /** A row's own button: the controller does the action on the ids its need carries; the list is read again. */
  const actOnRow = async (m: MachineJoin, need: MachineNeed) => {
    setActingId(m.id);
    setRowProblem(undefined);
    try {
      await actOnNeed(client, need);
    } catch (e) {
      setRowProblem(e instanceof Error ? e.message : JW.rowSetupFailed);
    }
    setActingId(undefined);
    joinRows.reload();
  };
  const listRows = joinTableRows(
    joinRows.rows ?? [],
    (m, need) => void actOnRow(m, need),
    actingId,
  );
  const mine = activeInfo();
  const tableRows: JoinTableRow[] = (() => {
    if (!mine) return listRows;
    const own = mine.need && mine.onAct ? { action: mine.need, onAct: mine.onAct } : {};
    const state = mine.need ? ('needs_you' as const) : ('joining' as const);
    if (!listRows.some((r) => r.name === nameOf))
      return [
        ...listRows,
        { id: `join:${nameOf}`, name: nameOf, state, detail: mine.detail, ...own },
      ];
    return listRows.map((r) =>
      r.name === nameOf
        ? {
            id: r.id,
            name: r.name,
            state: mine.need ? state : r.state === 'ready' ? state : r.state,
            detail: mine.detail,
            ...own,
          }
        : r,
    );
  })();
  const addAnother = () => startAgain();
  // LOOK425 (R4-4, D807): once a machine is handed to the table (its join goes on, or it is done), the wizard folds into the table: the step
  // shows the table and "Add another machine", so one wizard is open at a time. A stopped or failed join keeps the wizard for its own buttons.
  const folded =
    embedded &&
    target === 'other' &&
    tableRows.length > 0 &&
    phase !== 'stopped' &&
    phase !== 'failed' &&
    (step === 3 || step === 5 || step === 6 || (step === 4 && Boolean(machine)));
  const showAnother = embedded && step >= 3 && (folded || !(step === 4 && machine));
  const wizard = (
    <Wizard
      name="Add a machine"
      steps={names}
      current={shown}
      guide={
        step === 3 && addingThisPc
          ? 'The controller on this PC adds it to the pool. Nothing to run.'
          : step === 3 && method === 'link'
            ? JW.guideLink
            : step === 0
              ? {
                  scan: SCAN_WORDS.guide,
                  join: usingSsh ? JW.guideSignIn : JW.guideOpen,
                }[kind]
              : step === 5
                ? JW.guideReady
                : step === 6
                  ? JW.guideCheck
                  : step === 7
                    ? JW.guideCheck
                    : undefined
      }
      phase={step === 7 ? 'running' : phase}
      reading={
        step === 5
          ? 'Looking at what the machine has'
          : step === 7
            ? 'Reading what crsp suggests'
            : 'Reading the controller'
      }
      progress={
        step === 7
          ? { text: PW.makingFromReview(nameOf) }
          : phase === 'running' && step === 5 && setup
            ? {
                text:
                  setup.phase === 'restarting'
                    ? JW.restarting(setup.machine_name)
                    : JW.installing(setup.machine_name),
                // LOOK391: the bar is the steps done of all the steps (the download by its bytes), never full before the end.
                ...(setup.phase === 'installing' ? setupBar(setup) : {}),
              }
            : phase === 'running' && step === 6
              ? {
                  text: JW.checkRunning(nameOf),
                  value: check ? check.rows.filter((r) => r.status === 'done').length : 0,
                  max: 4,
                }
              : phase === 'running' && addingThisPc
                ? { text: 'Waiting for this PC to join' }
                : phase === 'running' && method === 'link'
                  ? {
                      // LOOK423 (R3-1): no "about N min left" here: that was the time the link lasts, read as a wait. The link's end is a fact on the step.
                      text: link
                        ? link.progress === 'waiting'
                          ? `Waiting for ${link.name} to open the link`
                          : (PROGRESS_STEPS.find((p) => p.id === progress)?.name ?? '')
                        : 'Making the link',
                      ...(link
                        ? { value: stepsDone(progress), max: PROGRESS_STEPS.length }
                        : {}),
                    }
                  : phase === 'running'
                    ? {
                        text: created
                          ? (PROGRESS_STEPS.find((p) => p.id === progress)?.name ??
                            'Waiting for the agent')
                          : usingSsh
                            ? JW.signingIn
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
      progressList={
        step === 6 && check
          ? check.rows.map((r) => ({
              name: r.name,
              status: r.status,
              ...(r.detail ? { detail: r.detail } : {}),
            }))
          : undefined
      }
      canStop={step !== 7}
      stopping={stopping}
      onStop={() => void stop()}
      // LOOK369: Joining and Done have no Back: a join in progress is stopped, not left, and Done is the end. The shared wizard hides Back
      // with `noBack` (port T1); a Wizard without it ignores the prop and shows a Back that does nothing here.
      {...{ noBack: step >= 3 }}
      onBack={() => {
        if (step >= 3) return;
        endScan();
        setSub(Math.max(0, sub - 1));
        if (sub - 1 <= 0) setTarget('other');
      }}
      onStep={(i) => {
        if (step >= 3 || i >= shown) return;
        endScan();
        setErrors([]);
        setStep(0);
        setSub(i);
        setPhase('first-run');
      }}
      primary={
        step === 5 && setup
          ? setup.phase === 'asking' ||
            setup.phase === 'installing' ||
            setup.phase === 'failed'
            ? {
                label:
                  setup.phase === 'failed'
                    ? setup.items.some((i) => i.failure?.setting)
                      ? JW.checkAgain
                      : JW.tryAgain
                    : JW.install,
                busyLabel: JW.installBusy,
                onPress: () =>
                  void setupDo(setup.phase === 'failed' ? 'retry' : 'install'),
              }
            : setup.phase === 'needs_restart' || setup.phase === 'restarting'
              ? {
                  label: JW.restartNow,
                  busyLabel: JW.restartBusy,
                  onPress: () => void setupDo('restart_now'),
                }
              : setup.phase === 'later'
                ? { label: 'Finish', onPress: () => toRunners() }
                : { label: 'Next', onPress: () => void startCheck() }
          : step === 7
            ? {
                label: PW.makeChanges,
                busyLabel: PW.makeChanges,
                onPress: () => undefined,
                disabled: true,
              }
            : step === 6
              ? {
                  label: JW.checkAgain,
                  busyLabel: JW.checkAgainBusy,
                  onPress: () => void retryCheck(),
                }
              : step === 0 && kind === 'join' && hostChanged
                ? { label: JW.rescan, busyLabel: JW.rescanBusy, onPress: () => rescan() }
                : step === 0 && kind === 'join'
                  ? {
                      label: usingSsh
                        ? JW.start.ssh
                        : method === 'link'
                          ? JW.start.link
                          : method === 'download'
                            ? JW.start.installer
                            : JW.start.command,
                      busyLabel: 'Waiting for the machine',
                      onPress: () => void next(),
                    }
                  : {
                      label: 'Next',
                      busyLabel: 'Checking',
                      onPress: () => void next(),
                      disabled:
                        kind === 'scan' &&
                        (scanPick === '' || scanPick === 'address' || looking),
                      reason:
                        scanPick === 'address'
                          ? SCAN_WORDS.lookFirst
                          : SCAN_WORDS.pickFirst,
                    }
      }
      onStartAgain={startAgain}
      onTryAgain={startAgain}
      {...(onDone
        ? {
            // LOOK421 (D804): inside first run the Done step offers Add another machine (back to Find).
            embedded: true,
            ...(machine
              ? { donePrimary: { label: JW.addAnother, onPress: startAgain } }
              : {}),
          }
        : {
            // LOOK393 (D712): Done keeps Open the machine; Add another machine sits under it.
            donePrimary: machine
              ? {
                  label: JW.openMachine,
                  onPress: () => void navigate(`/pool/machines/${machine.id}`),
                }
              : {
                  label: 'Open Machines',
                  onPress: () => void navigate('/pool/machines'),
                },
          })}
    >
      {body}
    </Wizard>
  );
  if (!embedded)
    return (
      <Stack>
        {wizard}
        {step === 4 && machine && phase === 'done' ? (
          <Cluster>
            <Button onPress={startAgain}>{JW.addAnother}</Button>
          </Cluster>
        ) : null}
      </Stack>
    );
  return (
    <Stack>
      {tableRows.length > 0 ? (
        <Stack>
          <Text tone="muted">{JW.tableLead}</Text>
          {rowProblem ? <Message tone="problem">{rowProblem}</Message> : null}
          <JoinTable rows={tableRows} labels={JOIN_TABLE_LABELS} />
          {showAnother ? (
            <Cluster>
              <Button onPress={addAnother}>{JW.addAnother}</Button>
            </Cluster>
          ) : null}
        </Stack>
      ) : null}
      {folded ? null : wizard}
    </Stack>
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
