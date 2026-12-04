// LOOK122: Doctor, round 2 (D169, D170, D175). Checks are live and follow the simulated clock. Each problem has a real
// fix path inside crsp: a button that does it (busy, then the check turns green), or the exact steps and values to
// copy where the person must act outside crsp. Passing checks are folded; Run checks again is secondary.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ActionBar,
  Button,
  CodeBlock,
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
import { JOBS, MACHINES, clock, jobAt, machineWindowAt, type MachineDef } from './data';
import { Live } from './pages5';
import { effState, machineSetupPath } from './setup6';
import { useSim } from './sim';
import {
  LEFTOVER_COUNT,
  leftoverStep,
  removeLeftovers,
  runChecks,
  runFix,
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

function LeftoverPane({ s }: { s: Store }) {
  const { phase, done } = s.leftover;
  const machines = [...new Set(LEFTOVERS.map((l) => l.machine))];
  const running = phase === 'running';
  return (
    <Pane
      title={
        running
          ? `Removing ${LEFTOVER_COUNT} leftovers`
          : `Remove ${LEFTOVER_COUNT} leftovers?`
      }
      tone="needs"
    >
      <p className="p-fold-line">
        These {LEFTOVER_COUNT} items were made by an older install. No job uses them.
        Removing them frees their names and about 2.4 GB.
      </p>
      <div className="p-three">
        {machines.map((m) => (
          <div key={m}>
            <b>{m}</b>
            <ul className="p-plain">
              {LEFTOVERS.map((l, i) => ({ l, i }))
                .filter((x) => x.l.machine === m)
                .map(({ l, i }) => {
                  const kind: StatusKind = !running
                    ? 'off'
                    : i < done
                      ? 'ok'
                      : i === done
                        ? 'waiting'
                        : 'off';
                  const word = !running
                    ? l.kind
                    : i < done
                      ? 'removed'
                      : i === done
                        ? 'removing'
                        : 'queued';
                  return (
                    <li key={`${l.kind}${l.name}`}>
                      <Status kind={kind} word={word} /> <code>{l.name}</code>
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
          : 'Services are stopped, then deleted; folders are deleted. The runners that work now are not touched.'}
      </p>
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
}

interface Problem {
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
  link?: { to: string; label: string };
}

const urlProblems = new URLSearchParams(window.location.search).get('problem') ?? '';
const dockerOn = (t: number) => urlProblems.includes('docker') || (t >= 265 && t < 300);
const diskOn = (t: number) => urlProblems.includes('disk') || (t >= 300 && t < 325);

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

function problemsAt(t: number, s: Store): Problem[] {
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
        link: { to: machineSetupPath(m.id), label: `Open ${m.name}` },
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
      link: { to: machineSetupPath(m.id), label: `Open ${m.name}` },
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
              <LinkButton to="/setup/machines/add">Add a machine</LinkButton> The trend of
              the wait is in{' '}
              <Link className="ds-link" to="/analytics">
                Analytics
              </Link>
              .
            </p>
          </div>
        ),
      },
    });
  const flaky = JOBS.find((j) => j.id === 4241);
  if (flaky && jobAt(flaky, t).state === 'failed' && !s.fixed.flaky && t < 640)
    out.push({
      id: 'flaky',
      kind: 'waiting',
      word: 'flaky',
      title: 'personal-finances-management failed a time zone test',
      detail:
        'src/import/dates.test.ts fails only in UTC+13; it passed on the last 5 runs of main. Likely the test, not the runner.',
      fix: {
        id: 'flaky',
        label: 'Re-run the failed job',
        busyLabel: 'Re-running',
        ms: 2000,
        audit: 'luis-mc re-ran personal-finances-management test (attempt 2).',
      },
      outside: {
        summary: "I'll do it myself: fix the test",
        node: (
          <div>
            <p className="p-fold-line">
              Reproduce it on your computer with the time zone that fails, then fix the
              date handling:
            </p>
            <CodeBlock
              label="Reproduce the flaky test"
              text="TZ=Pacific/Auckland pnpm vitest run src/import/dates.test.ts"
            />
          </div>
        ),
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
  return out;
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
      id: 'failures',
      name: 'Failures caused by the machine',
      ok: !has('flaky'),
      fact: has('flaky') ? 'one flaky test, not the machine' : 'none in the last hour',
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

function ProblemRow({ p, s }: { p: Problem; s: Store }) {
  const fixBusy = p.fix ? Boolean(s.busy[p.fix.id]) : false;
  const confirmBusy = p.outside?.confirm ? Boolean(s.busy[p.outside.confirm.id]) : false;
  const open = s.leftover.phase;
  return (
    <li className="p-prob">
      <div className="p-row">
        <span className="p-row__main">
          <Status kind={p.kind} word={p.word} /> <b>{p.title}</b>
          <span className="p-sub">{p.detail}</span>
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
              kind="primary"
              busy={fixBusy}
              busyLabel={p.fix.busyLabel}
              onPress={() =>
                p.fix &&
                runFix(p.fix.id, p.fix.ms, {
                  kind: 'person',
                  who: 'luis-mc',
                  text: p.fix.audit,
                  code: `doctor.fix id=${p.fix.id} actor=luis-mc`,
                })
              }
            >
              Fix it
            </Button>
          ) : null}
          {p.leftover ? (
            <Button
              kind="primary"
              disabled={open !== 'idle'}
              onPress={() => leftoverStep('confirm')}
            >
              Remove the leftovers
            </Button>
          ) : null}
          {p.link ? (
            <Link className="ds-link" to={p.link.to}>
              {p.link.label}
            </Link>
          ) : null}
        </span>
      </div>
      {p.outside ? (
        <details className="ds-details" open={!p.fix && !p.leftover}>
          <summary>{p.outside.summary}</summary>
          {p.outside.node}
          {p.outside.confirm ? (
            <p className="p-fold-line">
              <Button
                kind="primary"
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

export function DoctorScreen() {
  const { t } = useSim();
  const s = useStore();
  const problems = problemsAt(t, s);
  const checks = checksAt(t, s, problems);
  const bad = checks.filter((c) => !c.ok);
  const good = checks.filter((c) => c.ok);
  const fixable = problems.filter((p) => p.fix && !s.busy[p.fix.id]);
  const lead = problems.length
    ? `${problems.length} ${problems.length === 1 ? 'thing needs' : 'things need'} you. ${good.length} of ${checks.length} checks pass.`
    : `Nothing needs you. All ${checks.length} checks pass.`;
  return (
    <Page>
      <PageHeader title="Doctor" lead={lead} />
      <Live
        text={`Live. Checks stream from the machines and update as they change (${clock(t)}).${s.checkedAt ? ` Last full check ${s.checkedAt}.` : ''}`}
      />
      {s.leftover.phase === 'gone' ? (
        <Message tone="done">The {LEFTOVER_COUNT} leftovers are removed.</Message>
      ) : null}
      {problems.length === 0 ? (
        <Message tone="done">
          Nothing to fix. Every machine is online and every check passes.
        </Message>
      ) : (
        <Pane title="Needs you" count={problems.length}>
          <ul className="p-plain">
            {problems.map((p) => (
              <ProblemRow key={p.id} p={p} s={s} />
            ))}
          </ul>
        </Pane>
      )}
      {s.leftover.phase === 'confirm' || s.leftover.phase === 'running' ? (
        <LeftoverPane s={s} />
      ) : null}
      <Pane
        title="Checks"
        count={checks.length}
        actions={
          <Button busy={s.checking} busyLabel="Checking" onPress={runChecks}>
            Run checks again
          </Button>
        }
      >
        {bad.length ? (
          <ul className="p-plain">
            {bad.map((c) => (
              <li key={c.id}>
                <Status kind="failed" word="problem" /> <b>{c.name}</b>: {c.fact}.
              </li>
            ))}
          </ul>
        ) : null}
        <details className="ds-details">
          <summary>{good.length} checks pass</summary>
          <ul className="p-plain">
            {good.map((c) => (
              <li key={c.id}>
                <Status kind="ok" word="ok" /> {c.name}: {c.fact}.
              </li>
            ))}
          </ul>
        </details>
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
