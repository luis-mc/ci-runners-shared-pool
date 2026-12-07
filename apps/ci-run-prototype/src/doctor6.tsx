// LOOK122: Doctor, round 2 (D169, D170, D175). Checks are live and follow the simulated clock. Each problem has a real
// fix path inside crsp: a button that does it (busy, then the check turns green), or the exact steps and values to
// copy where the person must act outside crsp. Passing checks are folded; Run checks again is secondary.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ActionBar,
  Button,
  CodeBlock,
  Disclosure,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  Segmented,
  Status,
  Steps,
  type StatusKind,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  RUNS,
  clock,
  jobAt,
  machineWindowAt,
  type MachineDef,
} from './data';
import { ExpandAll, useFold } from './parts';
import { CHECK_GROUPS, serverChecks, webhookCheck, type ServerCheck } from './checks';
import { demoOn, demoValue } from './demo';
import { Live } from './pages5';
import { ReadyWizard } from './ready6';
import { effState } from './setup6';
import {
  MACHINES_SETUP_PATH,
  placeName,
  placePath,
  placesOf,
  type Place,
} from './places';
import { hasProblem, troubleOf } from './setup8';
import { useSim } from './sim';
import {
  LEFTOVER_COUNT,
  leftoverStep,
  removeLeftovers,
  runChecks,
  runFix,
  serviceOf,
  useStore,
  type Store,
} from './store';
import { Bar } from './ui6';

// ---------------------------------------------------------------------------------------------------------------
// Leftovers (D170)

interface Leftover {
  machine: string;
  kind: 'service' | 'folder';
  name: string;
}

/** What each item is worth and why it is left over, for the result line (the console shows size, reason, result). */
function leftoverFact(
  l: Leftover,
  i: number,
): { size: string; why: string; kept?: string } {
  const mb = l.kind === 'folder' ? 90 + ((i * 37) % 130) : 1;
  const size = l.kind === 'folder' ? `${mb} MB` : 'a service entry';
  const why =
    l.kind === 'folder'
      ? 'work folder of a runner that is no longer registered'
      : 'service of a runner that is no longer registered';
  return i === 14
    ? { size, why, kept: 'kept: a file in it is open, removed after the next restart' }
    : { size, why };
}

function makeLeftovers(): Leftover[] {
  const out: Leftover[] = [];
  const add = (
    machine: string,
    svc: (n: number) => string,
    dir: (n: number) => string,
    count: number,
  ) => {
    for (let n = 1; n <= count; n += 1)
      out.push({ machine, kind: 'service', name: svc(n) });
    for (let n = 1; n <= count; n += 1)
      out.push({ machine, kind: 'folder', name: dir(n) });
  };
  add(
    'GameRoomPC',
    (n) => `actions.runner.luis-mc.win-${n}`,
    (n) => `C:\\actions-runner\\win-${n}`,
    5,
  );
  add(
    'Windows build box',
    (n) => `actions.runner.luis-mc.win-${n}`,
    (n) => `D:\\actions-runner\\win-${n}`,
    3,
  );
  add(
    'Linux server',
    (n) => `actions.runner.old-${n}.service`,
    (n) => `/opt/actions-runner-old-${n}`,
    3,
  );
  return out;
}
const LEFTOVERS = makeLeftovers();

export function LeftoverPane({ s }: { s: Store }) {
  const { phase, done } = s.leftover;
  const machines = [...new Set(LEFTOVERS.map((l) => l.machine))];
  const running = phase === 'running';
  const gone = phase === 'gone';
  const kept = LEFTOVERS.filter((_, i) => leftoverFact(LEFTOVERS[i] as Leftover, i).kept);
  return (
    <Pane
      title={
        gone
          ? `Leftovers: ${LEFTOVER_COUNT - kept.length} of ${LEFTOVER_COUNT} removed`
          : running
            ? `Removing ${LEFTOVER_COUNT} leftovers`
            : `Remove ${LEFTOVER_COUNT} leftovers?`
      }
      tone={gone ? undefined : 'needs'}
    >
      <p className="p-fold-line">
        {gone
          ? `Freed about 2.3 GB. ${kept.length} ${kept.length === 1 ? 'item was' : 'items were'} kept, see its line below. The runners that work were not touched.`
          : `These ${LEFTOVER_COUNT} items were made by an older install. No job uses them. Removing them frees their names and about 2.4 GB.`}
      </p>
      <div className="p-three">
        {machines.map((m) => (
          <div key={m}>
            <b>{m}</b>
            <ul className="p-plain">
              {LEFTOVERS.map((l, i) => ({ l, i }))
                .filter((x) => x.l.machine === m)
                .map(({ l, i }) => {
                  const fact = leftoverFact(l, i);
                  const finished = gone || (running && i < done);
                  const kind: StatusKind = finished
                    ? fact.kept
                      ? 'waiting'
                      : 'ok'
                    : running && i === done
                      ? 'waiting'
                      : 'off';
                  const word = finished
                    ? fact.kept
                      ? 'kept'
                      : 'removed'
                    : running && i === done
                      ? 'removing'
                      : running
                        ? 'queued'
                        : l.kind;
                  return (
                    <li key={`${l.kind}${l.name}`}>
                      <Status kind={kind} word={word} /> <code>{l.name}</code>
                      <span className="p-sub">
                        {fact.size}; {fact.why}.
                        {finished && fact.kept ? ` Result: ${fact.kept}.` : ''}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
      {running ? (
        <Bar
          pct={(done / LEFTOVER_COUNT) * 100}
          label={`${done} of ${LEFTOVER_COUNT} removed`}
        />
      ) : null}
      <p className="p-fold-line" role="status">
        {running
          ? `${done} of ${LEFTOVER_COUNT} removed.`
          : gone
            ? 'Done. This list stays until you leave the page.'
            : 'Services are stopped, then deleted; folders are deleted. The runners that work now are not touched.'}
      </p>
      {gone ? null : (
        <div className="p-row__act">
          <Button
            kind="danger"
            busy={running}
            busyLabel={`Removing ${done} of ${LEFTOVER_COUNT}`}
            onPress={removeLeftovers}
          >
            {`Remove ${LEFTOVER_COUNT} items`}
          </Button>
          <Button disabled={running} onPress={() => leftoverStep('idle')}>
            Cancel
          </Button>
        </div>
      )}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Problems

type OsId = 'windows' | 'macos' | 'linux';

interface Fix {
  id: string;
  label: string;
  busyLabel: string;
  ms: number;
  audit: string;
  /** A fix that removes something asks first, in the page: this says what will go. */
  confirm?: { text: string; button: string };
}

/** The Details fold of a problem: what crsp looked at, the command, and whether it needs an administrator. */
interface Info {
  target: string;
  command: string;
  admin: boolean;
  detail: string;
}

export interface Problem {
  id: string;
  kind: StatusKind;
  word: string;
  title: string;
  detail: string;
  fix?: Fix;
  /** Where crsp cannot act: the steps outside crsp, with the exact values to copy. */
  outside?: { summary: string; node: ReactNode; confirm?: Fix };
  /** The leftovers line opens a confirmation instead of a one-press fix. */
  leftover?: boolean;
  info?: Info;
  /** The problem also has the Get this machine ready wizard. */
  ready?: boolean;
  /** The element of Setup this problem belongs to (LOOK153); a repository also shows a problem a machine causes. */
  at?: Place[];
}

const dockerOn = (t: number) => demoOn('docker') || (t >= 265 && t < 300);
const diskOn = (t: number) => demoOn('disk') || (t >= 300 && t < 325);

function DockerSteps() {
  const [os, setOs] = useState<OsId>('windows');
  const body: Record<OsId, { steps: string[]; code: string }> = {
    windows: {
      steps: [
        'Open Docker Desktop from the Start menu and wait for "Engine running" at its bottom left.',
        'If it stays red, open PowerShell and run the line below, then open Docker Desktop again.',
        'Check it worked with docker version in the same PowerShell.',
      ],
      code: 'wsl --shutdown',
    },
    macos: {
      steps: [
        'Open Docker from Applications, or run the line below in Terminal.',
        'Wait for the whale in the menu bar to stop moving.',
        'Check it worked with docker version.',
      ],
      code: 'open -a Docker',
    },
    linux: {
      steps: [
        'Start the service with the line below.',
        'Check it runs with sudo systemctl status docker --no-pager.',
        'If it fails, read the last lines with sudo journalctl -u docker -n 30.',
      ],
      code: 'sudo systemctl start docker',
    },
  };
  return (
    <div>
      <Segmented<OsId>
        label="System of the machine"
        allLabel={null}
        value={os}
        onChange={(v) => v && setOs(v)}
        options={[
          { value: 'windows', label: 'Windows' },
          { value: 'macos', label: 'macOS' },
          { value: 'linux', label: 'Linux' },
        ]}
      />
      <Steps label="Start Docker by hand" steps={body[os].steps} />
      <CodeBlock label="Command to copy" text={body[os].code} />
    </div>
  );
}

export function problemsAt(t: number, s: Store): Problem[] {
  const out: Problem[] = [];
  for (const m of MACHINES) {
    const st = effState(m, t, s);
    const w = machineWindowAt(m, t);
    if (st === 'online') continue;
    const waiting = JOBS.filter(
      (j) => j.machine === m.id && jobAt(j, t).state === 'waiting',
    ).length;
    const waits = waiting
      ? ` ${waiting} ${waiting === 1 ? 'job waits' : 'jobs wait'} for it.`
      : '';
    if (st === 'draining') {
      out.push({
        id: `drain-${m.id}`,
        kind: 'waiting',
        word: 'draining',
        title: `${m.name} is draining for a ${w?.why ?? 'restart'}`,
        detail: `It finishes its jobs and takes no new ones.${waits}`,
        fix: {
          id: `drain-${m.id}`,
          label: 'Stop draining',
          busyLabel: 'Resuming',
          ms: 1500,
          audit: `luis-mc stopped draining ${m.name}.`,
        },
      });
      continue;
    }
    const reachable = m.id !== 'rpi5';
    out.push({
      id: `m-${m.id}`,
      kind: 'failed',
      word: 'offline',
      title: `${m.name} is offline since ${clock(w?.from ?? t)}`,
      detail: `${w?.why ?? 'No heartbeat'}.${reachable ? ' crsp can reconnect its agent.' : ' crsp cannot reach it, so it cannot restart the agent from here.'}${waits}`,
      ...(reachable
        ? {
            fix: {
              id: `m-${m.id}`,
              label: 'Reconnect it',
              busyLabel: 'Reconnecting',
              ms: 2200,
              audit: `luis-mc reconnected ${m.name}.`,
            },
          }
        : {
            outside: {
              summary: `crsp cannot reach ${m.name}, so it cannot fix this. Steps to bring it back`,
              node: (
                <div>
                  <Steps
                    label="Bring the machine back"
                    steps={[
                      'Check that the power supply and the network cable are plugged in; the lights on the board should blink.',
                      'From your computer, connect and restart the agent with the command below.',
                      'Wait up to 30 seconds. If it still shows offline, read the agent log with the second command.',
                    ]}
                  />
                  <CodeBlock
                    label="Restart the agent"
                    text="ssh pi@rpi5.local 'sudo systemctl restart crsp-agent'"
                  />
                  <CodeBlock
                    label="Read the agent log"
                    text="ssh pi@rpi5.local 'journalctl -u crsp-agent -n 40 --no-pager'"
                  />
                </div>
              ),
              confirm: {
                id: `m-${m.id}`,
                label: 'I did this, check again',
                busyLabel: 'Checking',
                ms: 2200,
                audit: `${m.name} came back and reported in.`,
              },
            },
          }),
    });
  }
  if (dockerOn(t) && !s.fixed.docker)
    out.push({
      id: 'docker',
      kind: 'failed',
      word: 'problem',
      title: 'Docker is not running on GameRoomPC',
      detail:
        'Linux jobs for GameRoomPC cannot start: its 6 runners are containers. Jobs wait for another machine until Docker runs.',
      fix: {
        id: 'docker',
        label: 'Start Docker',
        busyLabel: 'Starting Docker',
        ms: 2400,
        audit: 'luis-mc started Docker on GameRoomPC.',
      },
      outside: { summary: "I'll do it myself: steps by system", node: <DockerSteps /> },
      ready: true,
    });
  if (diskOn(t) && !s.fixed.disk)
    out.push({
      id: 'disk',
      kind: 'failed',
      word: 'problem',
      title: 'Linux server disk is 94% full',
      detail:
        'Only 8 GB are free on /var/lib/docker. Below 5 GB crsp stops taking new jobs there.',
      fix: {
        id: 'disk',
        label: 'Clean up now',
        busyLabel: 'Cleaning up',
        ms: 2600,
        audit:
          'luis-mc cleaned old workspaces and unused images on Linux server (freed 38 GB).',
      },
      outside: {
        summary: "I'll do it myself: free space by hand",
        node: (
          <div>
            <p className="p-fold-line">
              Clean up removes caches older than 7 days, stopped containers and unused
              images. By hand, on the Linux server:
            </p>
            <CodeBlock
              label="Free Docker space by hand"
              text="docker system prune -af --filter until=168h"
            />
          </div>
        ),
      },
    });
  const mac = MACHINES.find((m) => m.os === 'macos');
  const macWait = mac
    ? JOBS.filter((j) => j.machine === mac.id && jobAt(j, t).state === 'waiting').length
    : 0;
  if (mac && macWait >= 2)
    out.push({
      id: 'mac-queue',
      kind: 'waiting',
      word: 'waits',
      title: `macOS jobs wait for the one ${mac.name}`,
      detail: `${macWait} macOS jobs are in line now. Only 2 Tart VMs run at a time (an Apple limit). The line clears by itself. crsp cannot add a Mac for you; to shorten it for good, add one.`,
      outside: {
        summary: 'Add capacity: a second Mac',
        node: (
          <div>
            <Steps
              label="Add a second Mac"
              steps={[
                'Open Setup > Add a machine and pick macOS.',
                'Run the one install command it shows on the new Mac.',
                'crsp makes its Tart runners; waiting jobs move over within a minute.',
              ]}
            />
            <p className="p-fold-line">
              <LinkButton to={`${MACHINES_SETUP_PATH}/add`}>Add a machine</LinkButton> The
              trend of the wait is in{' '}
              <Link className="ds-link" to="/analytics">
                Analytics
              </Link>
              .
            </p>
          </div>
        ),
      },
    });
  // LOOK153: problems of a repository and of a machine that Setup shows on their element and that Doctor lists once.
  const lacksPerm = s.perm['luis-mc/padevia'] !== 'ok' && !s.fixed['perm-padevia'];
  if (lacksPerm)
    out.push({
      id: 'perm-padevia',
      kind: 'failed',
      word: 'problem',
      title: 'crsp cannot read the Actions settings of padevia',
      detail:
        'The crsp App has no "Actions: read" permission on this repository, so crsp cannot see whether self-hosted runners are allowed.',
      fix: {
        id: 'perm-padevia',
        label: 'Allow crsp to read Actions settings',
        busyLabel: 'Asking',
        ms: 1800,
        audit: 'luis-mc allowed the crsp App to read Actions settings of padevia.',
      },
    });
  if (hasProblem('runners') && !s.fixed['cpucap'])
    out.push({
      id: 'cpucap',
      kind: 'failed',
      word: 'problem',
      title: 'CPU cap failed on Windows build box',
      detail:
        'Windows kept its own limit, so jobs may use more than 60% of the processor.',
      fix: {
        id: 'cpucap',
        label: 'Set the CPU cap again',
        busyLabel: 'Setting it',
        ms: 1400,
        audit: 'luis-mc set the CPU cap on Windows build box again.',
      },
    });
  for (const x of troubleOf(s))
    out.push({
      id: x.id,
      kind: x.kind === 'failed' ? 'failed' : 'waiting',
      word: x.word,
      title: `Runner ${x.name} on ${MACHINES.find((y) => y.id === x.machineId)?.name ?? 'a machine'}: ${x.word}`,
      detail: x.reason,
      fix: { id: x.id, label: x.fix, busyLabel: x.busy, ms: 1600, audit: x.audit },
    });
  if (serviceOf(s) !== 'up')
    out.push({
      id: 'service',
      kind: 'failed',
      word: 'problem',
      title: 'The runner service did not start on Windows build box',
      detail: 'Its 3 runners take no jobs until the service runs.',
      fix: {
        id: 'service',
        label: 'Start the service',
        busyLabel: 'Starting',
        ms: 2200,
        audit: 'luis-mc started the runner service on Windows build box.',
      },
    });
  // The two runner-removal fixes of the console: a runner only GitHub knows, and a record only crsp knows.
  if (!s.fixed['gh-only'])
    out.push({
      id: 'gh-only',
      kind: 'waiting',
      word: 'GitHub only',
      title: 'A runner is on GitHub but crsp has no record of it: old-win-9',
      detail:
        'It shows offline in the GitHub runner list of luis-mc and takes no jobs. A job asking for its labels would wait for it.',
      fix: {
        id: 'gh-only',
        label: 'Remove it from GitHub',
        busyLabel: 'Removing',
        ms: 1800,
        audit: 'luis-mc removed the runner old-win-9 from GitHub.',
        confirm: {
          text: 'Remove the runner old-win-9 from GitHub? It is offline and crsp has no record of it, so no job uses it. It cannot be undone; the runner would have to register again.',
          button: 'Remove old-win-9',
        },
      },
    });
  if (!s.fixed['crsp-only'])
    out.push({
      id: 'crsp-only',
      kind: 'waiting',
      word: 'crsp only',
      title: 'crsp has a record of a runner that GitHub does not know: docker-4',
      detail:
        'The record says it sits on Linux server, but GitHub has no such runner. crsp waits for it for jobs that never start.',
      fix: {
        id: 'crsp-only',
        label: 'Delete the record',
        busyLabel: 'Deleting',
        ms: 1600,
        audit: 'luis-mc deleted the crsp record of runner docker-4.',
        confirm: {
          text: 'Delete the crsp record of docker-4? GitHub has no runner of that name. The machine and its other runners are not touched.',
          button: 'Delete the record',
        },
      },
    });
  if (demoOn('webhook') && !s.fixed.webhook)
    out.push({
      id: 'webhook',
      kind: 'waiting',
      word: 'late',
      title: 'GitHub does not answer the webhook: last delivery 3 h ago',
      detail: 'New jobs are found by polling for now, up to 15 s late. Runs still start.',
      fix: {
        id: 'webhook',
        label: 'Send a test delivery',
        busyLabel: 'Sending',
        ms: 1800,
        audit: 'luis-mc redelivered the last 2 webhook events; GitHub answered 200.',
      },
    });
  if (s.leftover.phase !== 'gone')
    out.push({
      id: 'leftovers',
      kind: 'waiting',
      word: 'left over',
      title: `${LEFTOVER_COUNT} runner services left by an older install`,
      detail: 'They take no jobs; removing them frees their names and disk.',
      leftover: true,
    });
  for (const p of out) {
    const i = p.info ?? infoOf(p);
    if (i) p.info = i;
    p.at = placesOf(p.id);
  }
  // A problem a machine causes also shows on the repositories it hurts, with a link to the machine.
  const queue = out.find((p) => p.id === 'mac-queue');
  if (queue && mac)
    for (const repo of new Set(
      JOBS.filter((j) => j.machine === mac.id && jobAt(j, t).state === 'waiting').map(
        (j) => RUNS.find((r) => r.jobs.includes(j.id))?.repo ?? '',
      ),
    ))
      if (repo) queue.at = [...(queue.at ?? []), { kind: 'repo', repo, via: mac.id }];
  return out;
}

const INFO: Record<string, Info> = {
  docker: {
    target: 'GameRoomPC, Docker Desktop service',
    command: 'Start-Service com.docker.service',
    admin: true,
    detail:
      'The Docker engine did not answer for 40 s. Its 6 Linux runners are containers.',
  },
  disk: {
    target: 'Linux server, /var/lib/docker',
    command: 'docker system prune -af --filter until=168h',
    admin: true,
    detail: '8 GB free of 128 GB. crsp stops new jobs below 5 GB.',
  },
  'mac-queue': {
    target: 'Mac mini, Tart VM slots',
    command: 'crsp machine add --os macos',
    admin: false,
    detail: 'Two VMs at a time is an Apple limit, not a crsp setting.',
  },
  leftovers: {
    target: '3 machines, 11 services and 11 folders',
    command: 'crsp runner cleanup --old-install',
    admin: true,
    detail: 'Services and folders made by an older install, with no runner behind them.',
  },
  'gh-only': {
    target: 'GitHub runner list of luis-mc, runner old-win-9',
    command: 'crsp runner delete-github old-win-9',
    admin: false,
    detail: 'GitHub shows it offline since 27 Nov; crsp has no machine or record for it.',
  },
  'crsp-only': {
    target: 'crsp record docker-4 on Linux server',
    command: 'crsp runner delete-record docker-4',
    admin: false,
    detail: 'The registration was removed on GitHub; the record stayed.',
  },
  service: {
    target: 'Windows build box, service crsp-runner',
    command: 'Start-Service crsp-runner',
    admin: true,
    detail: 'Windows reported the service as stopped after the last restart.',
  },
  webhook: {
    target: 'GitHub App webhook of luis-mc',
    command: 'crsp webhook test --redeliver last-2',
    admin: false,
    detail: 'The last 2 deliveries got no answer within 10 s.',
  },
};

function infoOf(p: Problem): Info | undefined {
  const known = INFO[p.id];
  if (known) return known;
  const id = p.id.replace(/^(m|drain)-/, '');
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  return p.id.startsWith('drain-')
    ? {
        target: m.name,
        command: `crsp machine resume ${m.id}`,
        admin: false,
        detail: 'The machine takes no new jobs until it is resumed or restarted.',
      }
    : {
        target: m.name,
        command:
          m.id === 'rpi5'
            ? "ssh pi@rpi5.local 'sudo systemctl restart crsp-agent'"
            : `crsp machine reconnect ${m.id}`,
        admin: m.id === 'rpi5',
        detail: 'No heartbeat from the agent of this machine.',
      };
}

interface Check {
  id: string;
  name: string;
  ok: boolean;
  fact: string;
}

function checksAt(t: number, s: Store, problems: readonly Problem[]): Check[] {
  const has = (id: string) => problems.some((p) => p.id === id);
  const off = MACHINES.filter((m: MachineDef) => effState(m, t, s) === 'offline');
  const total = MACHINES.reduce((n, m) => n + m.runners.length, 0);
  return [
    {
      id: 'machines',
      name: 'Machines reachable',
      ok: off.length === 0,
      fact: off.length
        ? `${MACHINES.length - off.length} of ${MACHINES.length}; ${off.map((m) => m.name).join(', ')} not`
        : `${MACHINES.length} of ${MACHINES.length}`,
    },
    {
      id: 'docker',
      name: 'Docker running',
      ok: !has('docker'),
      fact: has('docker') ? 'not on GameRoomPC' : 'on every machine that needs it',
    },
    {
      id: 'disk',
      name: 'Disk on every machine',
      ok: !has('disk'),
      fact: has('disk') ? 'Linux server 94% full' : 'at least 40 GB free',
    },
    {
      id: 'capacity',
      name: 'Capacity',
      ok: !has('mac-queue'),
      fact: has('mac-queue') ? 'macOS jobs wait for a slot' : 'no job waits for a slot',
    },
    {
      id: 'leftover',
      name: 'Old runner services',
      ok: !has('leftovers'),
      fact: has('leftovers') ? `${LEFTOVER_COUNT} left over` : 'none',
    },
    {
      id: 'runners',
      name: 'Runners registered on GitHub',
      ok: true,
      fact: `${total} of ${total}`,
    },
    { id: 'app', name: 'GitHub App', ok: true, fact: 'installed, can read Actions' },
    {
      id: 'labels',
      name: 'Every runs-on line has a runner',
      ok: off.length === 0,
      fact: off.length
        ? `not while ${off.map((m) => m.name).join(' and ')} ${off.length === 1 ? 'is' : 'are'} offline`
        : 'yes',
    },
    {
      id: 'demand',
      name: 'New jobs seen',
      ok: true,
      fact: 'within 1 s from the runners, 15 s from GitHub',
    },
    { id: 'cache', name: 'Caches', ok: true, fact: '14 GB of 60 GB' },
    { id: 'images', name: 'Images', ok: true, fact: 'Linux and macOS images up to date' },
    { id: 'clock', name: 'Clocks in step', ok: true, fact: 'within 1 s' },
    { id: 'install', name: 'crsp itself', ok: true, fact: 'v0.1.28, services running' },
  ];
}

/** One problem, the same on Doctor, on a repository, a machine, a runner (LOOK153, CORE-1): state word, title, what is
 * wrong, the fix text, the Fix button. On Doctor `where` names the element and opens it at the problem; on a repository
 * that a machine hurts, `cause` links the machine. */
export function ProblemRow({
  p,
  s,
  onReady,
  where,
  cause,
}: {
  p: Problem;
  s: Store;
  onReady?: () => void;
  where?: Place | undefined;
  cause?: Place | undefined;
}) {
  const [asking, setAsking] = useState(false);
  const fixBusy = p.fix ? Boolean(s.busy[p.fix.id]) : false;
  const confirmBusy = p.outside?.confirm ? Boolean(s.busy[p.outside.confirm.id]) : false;
  const open = s.leftover.phase;
  const doFix = () =>
    p.fix &&
    runFix(p.fix.id, p.fix.ms, {
      kind: 'person',
      who: 'luis-mc',
      text: p.fix.audit,
      code: `doctor.fix id=${p.fix.id} actor=luis-mc`,
    });
  return (
    <li className="p-prob" id={`problem-${p.id}`}>
      <div className="p-row">
        <span className="p-row__main">
          <Status kind={p.kind} word={p.word} /> <b>{p.title}</b>
          <span className="p-sub">{p.detail}</span>
          {where ? (
            <span className="p-sub">
              Where: {placeName(where)}.{' '}
              <Link className="ds-link" to={placePath(where, p.id)}>
                Open
              </Link>
            </span>
          ) : null}
          {cause ? (
            <span className="p-sub">
              Caused by {placeName(cause)}.{' '}
              <Link className="ds-link" to={placePath(cause, p.id)}>
                Open it
              </Link>
            </span>
          ) : null}
          {p.fix ? (
            <span className="p-sub">
              Fix it: crsp will {p.fix.label.charAt(0).toLowerCase()}
              {p.fix.label.slice(1)}.
            </span>
          ) : null}
        </span>
        <span className="p-row__act">
          {p.fix ? (
            <Button
              busy={fixBusy}
              busyLabel={p.fix.busyLabel}
              disabled={asking}
              onPress={() => (p.fix?.confirm ? setAsking(true) : doFix())}
            >
              Fix it
            </Button>
          ) : null}
          {p.ready && onReady ? (
            <Button onPress={onReady}>Get this machine ready</Button>
          ) : null}
          {p.leftover ? (
            <Button disabled={open !== 'idle'} onPress={() => leftoverStep('confirm')}>
              Remove the leftovers
            </Button>
          ) : null}
        </span>
      </div>
      {asking && p.fix?.confirm ? (
        <Message tone="needs-you">
          {p.fix.confirm.text}{' '}
          <Button
            kind="danger"
            onPress={() => {
              setAsking(false);
              doFix();
            }}
          >
            {p.fix.confirm.button}
          </Button>{' '}
          <Button onPress={() => setAsking(false)}>Cancel</Button>
        </Message>
      ) : null}
      {p.info ? (
        <Disclosure summary="Details">
          <ul className="p-plain">
            <li>
              <b>What crsp saw:</b> {p.info.detail}
            </li>
            <li>
              <b>Target:</b> {p.info.target}
            </li>
            <li>
              <b>Needs an administrator:</b>{' '}
              {p.info.admin
                ? 'yes, the person who signs in on that machine'
                : 'no, crsp does it with its own access'}
            </li>
          </ul>
          <CodeBlock label={`Fix command for ${p.id}`} text={p.info.command} />
        </Disclosure>
      ) : null}
      {p.outside ? (
        <details className="ds-details" open={!p.fix && !p.leftover}>
          <summary>{p.outside.summary}</summary>
          {p.outside.node}
          {p.outside.confirm ? (
            <p className="p-fold-line">
              <Button
                busy={confirmBusy}
                busyLabel={p.outside.confirm.busyLabel}
                onPress={() => {
                  const f = p.outside?.confirm;
                  if (f)
                    runFix(f.id, f.ms, {
                      kind: 'machine',
                      who: p.title,
                      text: f.audit,
                      code: `agent.report id=${f.id}`,
                    });
                }}
              >
                {p.outside.confirm.label}
              </Button>
            </p>
          ) : null}
        </details>
      ) : null}
    </li>
  );
}

/** Every check of the pool: the ones computed from the clock first, then the server's list with the webhook. */
function allChecks(t: number, s: Store, problems: readonly Problem[]): ServerCheck[] {
  const live: ServerCheck[] = checksAt(t, s, problems).map((c) => ({
    id: c.id,
    group: 'Pool',
    name: c.name,
    ok: c.ok,
    fact: c.fact,
  }));
  const hook = webhookCheck(problems.some((p) => p.id === 'webhook'));
  const reg: ServerCheck[] = [
    {
      id: 'orphan-gh',
      group: 'Runners',
      name: 'Runners on GitHub that crsp does not know',
      ok: !problems.some((p) => p.id === 'gh-only'),
      fact: problems.some((p) => p.id === 'gh-only') ? 'old-win-9' : 'none',
    },
    {
      id: 'orphan-crsp',
      group: 'Runners',
      name: 'crsp records that GitHub does not know',
      ok: !problems.some((p) => p.id === 'crsp-only'),
      fact: problems.some((p) => p.id === 'crsp-only') ? 'docker-4' : 'none',
    },
  ];
  return [...live, hook, ...reg, ...serverChecks()];
}

function CheckList({ checks, group }: { checks: readonly ServerCheck[]; group: string }) {
  return (
    <ul className="p-plain" aria-label={group}>
      {checks.map((c) => (
        <li key={c.id}>
          <Status kind={c.ok ? 'ok' : 'failed'} word={c.ok ? 'ok' : 'problem'} /> {c.name}
          : {c.fact}.
        </li>
      ))}
    </ul>
  );
}

export function DoctorScreen() {
  const { t } = useSim();
  const s = useStore();
  const [ready, setReady] = useState(() => demoValue('ready') !== '');
  const problems = [...problemsAt(t, s)].sort(
    (a, b) => Number(b.kind === 'failed') - Number(a.kind === 'failed'),
  );
  const checks = allChecks(t, s, problems);
  const bad = checks.filter((c) => !c.ok);
  const good = checks.filter((c) => c.ok);
  const fixable = problems.filter((p) => p.fix && !p.fix.confirm && !s.busy[p.fix.id]);
  const lead = problems.length
    ? `${problems.length} ${problems.length === 1 ? 'thing needs' : 'things need'} you. ${good.length} of ${checks.length} checks pass.`
    : `Nothing needs you. All ${checks.length} checks pass.`;
  const hook = checks.find((c) => c.id === 'webhook');
  const fold = useFold(CHECK_GROUPS.filter((g) => good.some((c) => c.group === g)));
  return (
    <Page>
      <PageHeader title="Doctor" lead={lead} />
      <Live
        text={`Live. ${checks.length} checks stream from the controller and the machines and update as they change (${clock(t)}).${s.checkedAt ? ` Last full check ${s.checkedAt}.` : ''}`}
      />
      {s.leftover.phase === 'gone' ? (
        <Message tone="done">The {LEFTOVER_COUNT} leftovers are handled.</Message>
      ) : null}
      {problems.length === 0 ? (
        <Message tone="done">
          Nothing to fix. Every machine is online and every check passes.
        </Message>
      ) : (
        <Pane title="Needs you" count={problems.length}>
          <ul className="p-plain">
            {problems.map((p) => (
              <ProblemRow
                key={p.id}
                p={p}
                s={s}
                onReady={() => setReady(true)}
                where={p.at?.[0]}
              />
            ))}
          </ul>
        </Pane>
      )}
      {ready && !s.fixed.docker ? <ReadyWizard onClose={() => setReady(false)} /> : null}
      {s.leftover.phase !== 'idle' ? <LeftoverPane s={s} /> : null}
      <Pane
        title="Checks"
        count={checks.length}
        actions={
          <>
            <ExpandAll
              what="check groups"
              allOpen={fold.allOpen}
              allClosed={fold.allClosed}
              onExpand={fold.expandAll}
              onCollapse={fold.collapseAll}
            />
            <Button busy={s.checking} busyLabel="Checking" onPress={runChecks}>
              Run checks again
            </Button>
          </>
        }
      >
        {bad.length ? (
          <CheckList checks={bad} group="Checks with a problem" />
        ) : (
          <p className="p-fold-line">No check has a problem.</p>
        )}
        {hook?.ok ? (
          <p className="p-fold-line">
            <Status
              kind={hook.ok ? 'ok' : 'waiting'}
              word={hook.ok ? 'webhook ok' : 'webhook late'}
            />{' '}
            {hook.name}: {hook.fact}.
          </p>
        ) : null}
        {CHECK_GROUPS.map((g) => {
          const mine = good.filter((c) => c.group === g);
          const bads = bad.filter((c) => c.group === g).length;
          return mine.length ? (
            <details
              className="ds-details"
              key={g}
              open={fold.isOpen(g)}
              onToggle={(e) => fold.set(g, e.currentTarget.open)}
            >
              <summary>
                {g}: {mine.length} pass{bads ? `, ${bads} with a problem above` : ''}
              </summary>
              <CheckList checks={mine} group={g} />
            </details>
          ) : null;
        })}
        <Disclosure summary="Advanced: where GitHub sends events">
          <ul className="p-plain">
            <li>
              <b>Public address:</b> <code>https://crsp.example.net/webhook</code>
            </li>
            <li>
              <b>Real webhooks:</b> on. <b>Polling fallback:</b> every 15 s.
            </li>
          </ul>
        </Disclosure>
      </Pane>
      {fixable.length ? (
        <ActionBar
          label="Doctor"
          status={`${fixable.length} ${fixable.length === 1 ? 'problem' : 'problems'} crsp can fix for you.`}
          primary={
            <Button
              kind="primary"
              onPress={() =>
                fixable.forEach(
                  (p) =>
                    p.fix &&
                    runFix(p.fix.id, p.fix.ms, {
                      kind: 'person',
                      who: 'luis-mc',
                      text: p.fix.audit,
                      code: `doctor.fix id=${p.fix.id} actor=luis-mc`,
                    }),
                )
              }
            >
              {`Fix ${fixable.length === 1 ? 'it' : `all ${fixable.length}`}`}
            </Button>
          }
        />
      ) : null}
    </Page>
  );
}
