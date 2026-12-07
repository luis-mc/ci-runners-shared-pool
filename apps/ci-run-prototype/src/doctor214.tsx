// LOOK214 (owner, 07 Dec: "doctor is very hard to understand, so much text, lack of focus on fixing stuff"): Doctor is
// built around fixing. One status line with the live mark; the To fix table, one row a problem (level glyph, the object
// as a link and a short what, its Fix button on the row; why and what the fix does only in the row's expand); Fix all
// for the safe fixes; passing checks as one folded line per group. `ProblemTable` is the ONE problem list: Doctor and
// every element page (machine, runner, repository, Machines) draw their problems with it. The problem data
// (`problemsAt`) is the round-2 model of LOOK122/LOOK153, moved here from doctor6.tsx. Demo data only.
// Demo states: `?show=healthy` (nothing to fix), `?show=norun` (no check has run), `?show=role=viewer` (cannot fix),
// `?problem=docker,disk,webhook,service,runners` (many), `?preset=doctor-problems`.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ActionBar,
  Button,
  CodeBlock,
  Dialog,
  Disclosure,
  FactGrid,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  Segmented,
  Status,
  Steps,
  Table,
  Text,
  TextLink,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  RUNS,
  clock,
  jobAt,
  machineById,
  machineWindowAt,
  type MachineDef,
} from './data';
import { CHECK_GROUPS, serverChecks, webhookCheck, type ServerCheck } from './checks';
import { demoOn, demoValue } from './demo';
import { SUGGESTIONS_PATH, openSuggestions } from './analytics215';
import { fact } from './parts';
import { ReadyWizard } from './ready6';
import { effState } from './setup6';
import {
  MACHINES_SETUP_PATH,
  placeName,
  placePath,
  placesOf,
  runnerOfMachine,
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
import { Bar } from './bars11';
import { DOCTOR_WORDS as W, TOP_WORDS } from './words';
import { fixTopicOf, helpPath } from './help214';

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
          value={Math.round((done / LEFTOVER_COUNT) * 100)}
          label={`${done} of ${LEFTOVER_COUNT} removed`}
          warnAt={101}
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
  /** What the fix does, for the row's expand (never shown by default). */
  does: string;
  /** A fix that removes something asks first, in the page: this says what will go. */
  confirm?: { text: string; button: string };
}

/** The Details fold of a problem: what crsp looked at, the command, and whether it needs an administrator. */
interface Info {
  target: string;
  /** The crsp or system command for the fix, where one exists. */
  command?: string;
  admin: boolean;
  detail: string;
}

export interface Problem {
  id: string;
  kind: StatusKind;
  word: string;
  /** The long title (Overview, a list row's mark). */
  title: string;
  /** LOOK214: the row of the To fix table: the object's name (a link to its page) and a short what. */
  obj: string;
  what: string;
  detail: string;
  fix?: Fix;
  /** Where crsp cannot act: the steps outside crsp, with the exact values to copy. */
  outside?: { summary: string; node: ReactNode; confirm?: Fix };
  /** A problem crsp cannot fix but the person can start from a page: the row's action opens it. */
  go?: { label: string; to: string };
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
  // `?show=healthy`: the pool with nothing to fix (the empty state of Doctor and the element pages).
  if (demoOn('healthy')) return [];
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
        obj: m.name,
        what: `draining for a ${w?.why ?? 'restart'}`,
        detail: `It finishes its jobs and takes no new ones.${waits}`,
        fix: {
          id: `drain-${m.id}`,
          label: 'Stop draining',
          busyLabel: 'Resuming',
          does: 'Lets the machine take new jobs again. Running jobs are not touched.',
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
      obj: m.name,
      what: `offline since ${clock(w?.from ?? t)}`,
      detail: `${w?.why ?? 'No heartbeat'}.${reachable ? ' crsp can reconnect its agent.' : ' crsp cannot reach it, so it cannot restart the agent from here.'}${waits}`,
      ...(reachable
        ? {
            fix: {
              id: `m-${m.id}`,
              label: `Reconnect ${m.name}`,
              busyLabel: 'Reconnecting',
              does: 'Restarts the crsp agent on the machine through another machine of the pool.',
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
                does: 'Checks the machine again.',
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
      obj: 'GameRoomPC',
      what: 'Docker is not running',
      detail:
        'Linux jobs for GameRoomPC cannot start: its 6 runners are containers. Jobs wait for another machine until Docker runs.',
      fix: {
        id: 'docker',
        label: 'Start Docker',
        busyLabel: 'Starting Docker',
        does: 'Starts Docker Desktop and waits for its engine. Waiting Linux jobs then start there.',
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
      obj: 'Linux server',
      what: 'disk 94% full',
      detail:
        'Only 8 GB are free on /var/lib/docker. Below 5 GB crsp stops taking new jobs there.',
      fix: {
        id: 'disk',
        label: 'Clean up disk',
        busyLabel: 'Cleaning up',
        does: 'Removes caches older than 7 days, stopped containers and unused images. Never volumes.',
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
      obj: mac.name,
      what: `${macWait} macOS jobs wait for a slot`,
      go: { label: 'Add a Mac', to: `${MACHINES_SETUP_PATH}/add` },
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
              <TextLink to="/analytics">Wait trend in Analytics</TextLink>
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
      obj: 'padevia',
      what: 'no permission to read Actions settings',
      detail:
        'The crsp App has no "Actions: read" permission on this repository, so crsp cannot see whether self-hosted runners are allowed.',
      fix: {
        id: 'perm-padevia',
        label: 'Allow Actions read',
        busyLabel: 'Asking',
        does: 'Asks GitHub to give the crsp App "Actions: read" on padevia. You approve it on GitHub once.',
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
      obj: 'Windows build box',
      what: 'CPU cap did not apply',
      detail:
        'Windows kept its own limit, so jobs may use more than 60% of the processor.',
      fix: {
        id: 'cpucap',
        label: 'Set CPU cap',
        busyLabel: 'Setting it',
        does: 'Sets the 60% CPU cap on the job processes again and checks that Windows kept it.',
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
      obj: x.name,
      what: `runner ${x.word}`,
      detail: x.reason,
      fix: {
        id: x.id,
        label: `${x.fix.split(' ')[0] ?? x.fix} ${x.name}`,
        busyLabel: x.busy,
        ms: 1600,
        audit: x.audit,
        does: `${x.fix} for ${x.name}.`,
      },
    });
  if (serviceOf(s) !== 'up')
    out.push({
      id: 'service',
      kind: 'failed',
      word: 'problem',
      title: 'The runner service did not start on Windows build box',
      obj: 'Windows build box',
      what: 'runner service stopped',
      detail: 'Its 3 runners take no jobs until the service runs.',
      fix: {
        id: 'service',
        label: 'Start service',
        busyLabel: 'Starting',
        does: 'Starts the crsp-runner service. Its 3 runners take jobs again.',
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
      obj: 'old-win-9',
      what: 'on GitHub only, offline',
      detail:
        'It shows offline in the GitHub runner list of luis-mc and takes no jobs. A job asking for its labels would wait for it.',
      fix: {
        id: 'gh-only',
        label: 'Remove old-win-9',
        busyLabel: 'Removing',
        does: 'Removes the runner from the GitHub runner list of luis-mc. Cannot be undone.',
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
      obj: 'docker-4',
      what: 'record only in crsp',
      detail:
        'The record says it sits on Linux server, but GitHub has no such runner. crsp waits for it for jobs that never start.',
      fix: {
        id: 'crsp-only',
        label: 'Delete docker-4',
        busyLabel: 'Deleting',
        does: 'Deletes the crsp record only. The machine and its other runners are not touched.',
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
      obj: 'Webhook',
      what: 'no delivery for 3 h',
      detail: 'New jobs are found by polling for now, up to 15 s late. Runs still start.',
      fix: {
        id: 'webhook',
        label: 'Send test delivery',
        busyLabel: 'Sending',
        does: 'Asks GitHub to redeliver the last 2 events and checks the answer.',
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
      obj: '3 machines',
      what: `${LEFTOVER_COUNT} leftovers of an older install`,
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
    command: 'crsp machine join-file --os macos',
    admin: false,
    detail: 'Two VMs at a time is an Apple limit, not a crsp setting.',
  },
  leftovers: {
    target: '3 machines, 11 services and 11 folders',
    command: 'crsp machine leftovers gameroompc',
    admin: true,
    detail: 'Services and folders made by an older install, with no runner behind them.',
  },
  'gh-only': {
    target: 'GitHub runner list of luis-mc, runner old-win-9',
    command: 'crsp runner delete-offline',
    admin: false,
    detail: 'GitHub shows it offline since 27 Nov; crsp has no machine or record for it.',
  },
  'crsp-only': {
    target: 'crsp record docker-4 on Linux server',
    command: 'crsp runner remove docker-4',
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
        ...(m.id === 'rpi5'
          ? { command: "ssh pi@rpi5.local 'sudo systemctl restart crsp-agent'" }
          : {}),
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

// ---------------------------------------------------------------------------------------------------------------
// The checks

/** Every check of the pool: the ones computed from the clock first, then the server's list with the webhook. */
export function allChecks(
  t: number,
  s: Store,
  problems: readonly Problem[],
): ServerCheck[] {
  const live: ServerCheck[] = checksAt(t, s, problems).map((c) => ({
    id: c.id,
    group: 'Pool',
    name: c.name,
    ok: c.ok,
    fact: c.fact,
  }));
  const has = (id: string) => problems.some((p) => p.id === id);
  const reg: ServerCheck[] = [
    {
      id: 'orphan-gh',
      group: 'Runners',
      name: 'Runners on GitHub that crsp does not know',
      ok: !has('gh-only'),
      fact: has('gh-only') ? 'old-win-9' : 'none',
    },
    {
      id: 'orphan-crsp',
      group: 'Runners',
      name: 'crsp records that GitHub does not know',
      ok: !has('crsp-only'),
      fact: has('crsp-only') ? 'docker-4' : 'none',
    },
  ];
  return [...live, webhookCheck(has('webhook')), ...reg, ...serverChecks()];
}

// ---------------------------------------------------------------------------------------------------------------
// The one problem table (Doctor and every element page)

/** The page of the thing a problem is about. A runner the demo pool does not list has no page of its own, so it opens
 * its machine's page instead. */
export function objectPath(at: Place, problemId?: string): string {
  if (at.kind === 'runner') {
    const m = machineById(at.machine);
    if (!m || !runnerOfMachine(m, at.runner))
      return placePath({ kind: 'machine', id: at.machine }, problemId);
  }
  return placePath(at, problemId);
}

/** `?show=role=viewer`: a person who may look but not fix. */
export const isViewer = (): boolean => demoValue('role') === 'viewer';

const fixNow = (f: Fix, who = 'luis-mc') =>
  runFix(f.id, f.ms, {
    kind: 'person',
    who,
    text: f.audit,
    code: `doctor.fix id=${f.id} actor=${who}`,
  });

/** The row's expand: why, what the fix does, what crsp saw, the command, the by-hand steps. Never shown by default. */
function FixDetail({
  p,
  s,
  cause,
  onReady,
}: {
  p: Problem;
  s: Store;
  cause?: Place | undefined;
  onReady?: (() => void) | undefined;
}) {
  const confirm = p.outside?.confirm;
  const topic = fixTopicOf(p.id);
  const items: { name: string; value: ReactNode }[] = [
    { name: W.why, value: p.detail },
    ...(p.fix ? [{ name: W.does, value: p.fix.does }] : []),
    ...(p.info
      ? [
          { name: W.saw, value: p.info.detail },
          { name: W.target, value: p.info.target },
          { name: W.admin, value: p.info.admin ? W.adminYes : W.adminNo },
        ]
      : []),
    ...(topic
      ? [{ name: W.help, value: <TextLink to={helpPath(topic)}>{W.guide}</TextLink> }]
      : []),
    ...(cause
      ? [
          {
            name: W.cause,
            value: <TextLink to={objectPath(cause, p.id)}>{placeName(cause)}</TextLink>,
          },
        ]
      : []),
  ];
  return (
    <>
      <FactGrid items={items} dense />
      {p.info?.command ? (
        <CodeBlock label={`${W.command}: ${p.obj}`} text={p.info.command} />
      ) : null}
      {p.ready && onReady && !s.fixed.docker ? (
        <Button onPress={onReady}>{W.ready}</Button>
      ) : null}
      {p.outside ? (
        <Disclosure summary={p.outside.summary}>
          {p.outside.node}
          {confirm ? (
            <Button
              busy={Boolean(s.busy[confirm.id])}
              busyLabel={confirm.busyLabel}
              disabled={isViewer()}
              reason={isViewer() ? W.viewer : undefined}
              onPress={() =>
                runFix(confirm.id, confirm.ms, {
                  kind: 'machine',
                  who: p.obj,
                  text: confirm.audit,
                  code: `agent.report id=${confirm.id}`,
                })
              }
            >
              {confirm.label}
            </Button>
          ) : null}
        </Disclosure>
      ) : null}
    </>
  );
}

/** The ONE list of problems: one row each, worst first, its fix on the row, the long text in the row's expand. A link
 * ending in `#problem-<id>` scrolls to the row. `repo`: drawn on a repository page, so a problem a machine causes
 * names that machine. */
export function ProblemTable({
  problems,
  caption,
  repo,
  onReady,
}: {
  problems: readonly Problem[];
  caption: string;
  repo?: string | undefined;
  onReady?: (() => void) | undefined;
}) {
  const s = useStore();
  const nav = useNavigate();
  const { hash } = useLocation();
  const [asking, setAsking] = useState<Problem | null>(null);
  const viewer = isViewer();
  const ids = problems.map((p) => p.id).join();
  useEffect(() => {
    if (hash.startsWith('#problem-'))
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [hash, ids]);
  const rows = [...problems].sort(
    (a, b) => Number(b.kind === 'failed') - Number(a.kind === 'failed'),
  );
  const causeOf = (p: Problem): Place | undefined => {
    const hit = repo
      ? p.at?.find((x) => x.kind === 'repo' && x.repo === repo)
      : undefined;
    return hit?.kind === 'repo' && hit.via ? { kind: 'machine', id: hit.via } : undefined;
  };
  const cols: Column<Problem>[] = [
    {
      id: 'what',
      header: W.what,
      grow: 4,
      cell: (p) => {
        const at = p.at?.[0];
        return (
          <span id={`problem-${p.id}`}>
            <Status kind={p.kind} word={p.word} iconOnly />{' '}
            {at ? <TextLink to={objectPath(at)}>{p.obj}</TextLink> : p.obj} {p.what}
          </span>
        );
      },
      sort: (p) => (p.kind === 'failed' ? 0 : 1),
      line: 1,
    },
  ];
  const press = (p: Problem) => {
    const off = viewer ? { disabled: true, reason: W.viewer } : {};
    if (p.fix) {
      const f = p.fix;
      return {
        label: f.label,
        busy: Boolean(s.busy[f.id]),
        busyLabel: f.busyLabel,
        kind: f.confirm ? ('danger' as const) : ('default' as const),
        onPress: () => (f.confirm ? setAsking(p) : fixNow(f)),
        ...off,
      };
    }
    if (p.leftover) {
      const { phase, done } = s.leftover;
      return {
        label: `Remove ${LEFTOVER_COUNT}`,
        busy: phase === 'running',
        busyLabel: `Removing ${done} of ${LEFTOVER_COUNT}`,
        kind: 'danger' as const,
        disabled: viewer || phase === 'confirm',
        reason: viewer ? W.viewer : undefined,
        onPress: () => leftoverStep('confirm'),
      };
    }
    const c = p.outside?.confirm;
    if (c)
      return {
        label: W.checkAgain,
        busy: Boolean(s.busy[c.id]),
        busyLabel: c.busyLabel,
        onPress: () =>
          runFix(c.id, c.ms, {
            kind: 'machine',
            who: p.obj,
            text: c.audit,
            code: `agent.report id=${c.id}`,
          }),
        ...off,
      };
    if (p.go) {
      const to = p.go.to;
      return { label: p.go.label, onPress: () => void nav(to) };
    }
    return null;
  };
  return (
    <>
      <Table<Problem>
        caption={caption}
        columns={cols}
        rows={rows}
        rowKey={(p) => p.id}
        rowLabel={(p) => `${p.obj} ${p.what}`}
        fold="lines"
        detail={{
          label: 'Details',
          rowOpen: true,
          render: (p) => <FixDetail p={p} s={s} cause={causeOf(p)} onReady={onReady} />,
        }}
        action={{ label: W.fix, name: (p) => `${p.obj} ${p.what}`, press, wide: true }}
      />
      {asking?.fix?.confirm ? (
        <Dialog
          title={asking.fix.confirm.button}
          onClose={() => setAsking(null)}
          cancelLabel={W.confirmCancel}
          primary={{
            label: asking.fix.confirm.button,
            kind: 'danger',
            onPress: () => {
              const f = asking.fix;
              setAsking(null);
              if (f) fixNow(f);
            },
          }}
        >
          <p className="ds-text">{asking.fix.confirm.text}</p>
        </Dialog>
      ) : null}
    </>
  );
}

/** What an element page (machine, runner, repository, Machines) shows of its problems: the same table under a pane,
 * the Get-this-machine-ready wizard and the leftovers confirmation when they belong here; nothing when there are none. */
export function ProblemsPane({
  problems,
  repo,
  title = 'Needs you',
  emptyText,
}: {
  problems: readonly Problem[];
  repo?: string | undefined;
  title?: string | undefined;
  emptyText?: string | undefined;
}) {
  const s = useStore();
  const [ready, setReady] = useState(() => demoValue('ready') !== '');
  if (problems.length === 0)
    return emptyText ? (
      <Pane title={title} count={0}>
        <Message tone="note">{emptyText}</Message>
      </Pane>
    ) : null;
  return (
    <>
      <Pane title={title} count={problems.length} tone="problem">
        <ProblemTable
          problems={problems}
          caption={title}
          repo={repo}
          onReady={() => setReady(true)}
        />
      </Pane>
      {ready && !s.fixed.docker && problems.some((p) => p.id === 'docker') ? (
        <ReadyWizard onClose={() => setReady(false)} />
      ) : null}
      {s.leftover.phase !== 'idle' && problems.some((p) => p.id === 'leftovers') ? (
        <LeftoverPane s={s} />
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The page

const CHECK_COLUMNS: Column<ServerCheck>[] = [
  {
    id: 'state',
    header: W.severity,
    cell: (c) => (
      <Status kind={c.ok ? 'ok' : 'failed'} word={c.ok ? 'pass' : 'problem'} iconOnly />
    ),
  },
  { id: 'name', header: W.check, grow: 3, cell: (c) => c.name },
  { id: 'fact', header: W.fact, grow: 3, cell: (c) => c.fact, secondary: true },
];

export function DoctorScreen() {
  const { t } = useSim();
  const s = useStore();
  const viewer = isViewer();
  const [ready, setReady] = useState(() => demoValue('ready') !== '');
  const noRun = demoOn('norun') && !s.checkedAt;
  const suggested = openSuggestions(s);
  const problems = noRun ? [] : problemsAt(t, s);
  const checks = allChecks(t, s, problems);
  const pass = checks.filter((c) => c.ok);
  const safe = problems.filter((p) => p.fix && !p.fix.confirm && !s.busy[p.fix.id]);
  const busy = problems.filter((p) => p.fix && s.busy[p.fix.id]).length;
  return (
    <Page>
      <PageHeader
        title={W.title}
        lead={noRun ? W.noRun : undefined}
        facts={
          noRun
            ? undefined
            : [
                fact(problems.length, TOP_WORDS.toFix, 'danger'),
                fact(pass.length, TOP_WORDS.pass),
              ]
        }
        live={
          noRun
            ? undefined
            : {
                at: clock(t),
                text: `${W.status(problems.length, pass.length)} · ${clock(t)}`,
              }
        }
      />
      {s.leftover.phase === 'gone' ? (
        <Message tone="done">{W.leftoverDone(LEFTOVER_COUNT)}</Message>
      ) : null}
      {noRun ? (
        <p className="p-fold-line">
          <Button
            busy={s.checking}
            busyLabel={W.checking}
            disabled={viewer}
            reason={viewer ? W.viewer : undefined}
            onPress={runChecks}
          >
            {W.runFirst}
          </Button>
        </p>
      ) : problems.length === 0 ? null : (
        <Pane title={W.toFix} count={problems.length} tone="problem">
          <ProblemTable
            problems={problems}
            caption={W.toFix}
            onReady={() => setReady(true)}
          />
        </Pane>
      )}
      {ready && !s.fixed.docker ? <ReadyWizard onClose={() => setReady(false)} /> : null}
      {s.leftover.phase !== 'idle' && s.leftover.phase !== 'gone' ? (
        <LeftoverPane s={s} />
      ) : null}
      {noRun ? null : (
        <Pane
          title={W.passing}
          count={pass.length}
          actions={
            <Button
              busy={s.checking}
              busyLabel={W.checking}
              disabled={viewer}
              reason={viewer ? W.viewer : undefined}
              onPress={runChecks}
            >
              {W.runAgain}
            </Button>
          }
        >
          {CHECK_GROUPS.map((g) => {
            const mine = pass.filter((c) => c.group === g);
            return mine.length ? (
              <Disclosure key={g} summary={W.groupPass(g, mine.length)}>
                <Table<ServerCheck>
                  caption={g}
                  columns={CHECK_COLUMNS}
                  rows={mine}
                  rowKey={(c) => c.id}
                  compact
                  oneLine
                />
              </Disclosure>
            ) : null;
          })}
          {suggested.count > 0 ? (
            <Text tone="muted">
              <TextLink to={SUGGESTIONS_PATH}>
                {W.suggestionsLine(suggested.count, suggested.minutes)}
              </TextLink>
            </Text>
          ) : null}
        </Pane>
      )}
      <MoreSection title={W.more}>
        <FactGrid
          dense
          items={[
            { name: W.lastCheck, value: s.checkedAt || clock(t) },
            {
              name: W.webhookAddress,
              value: <code>https://crsp.example.net/webhook</code>,
            },
            { name: W.webhookMode, value: W.webhookModeValue },
          ]}
        />
      </MoreSection>
      {safe.length >= 2 || busy ? (
        <ActionBar
          label={W.title}
          status={busy ? W.fixing(busy) : W.safe(safe.length)}
          primary={
            <Button
              kind="primary"
              busy={busy > 0 && safe.length === 0}
              busyLabel={W.fixing(busy)}
              disabled={viewer || safe.length === 0}
              reason={viewer ? W.viewer : undefined}
              onPress={() => safe.forEach((p) => p.fix && fixNow(p.fix))}
            >
              {W.fixAll(safe.length)}
            </Button>
          }
        />
      ) : null}
    </Page>
  );
}
