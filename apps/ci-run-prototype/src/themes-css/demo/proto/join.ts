// LOOK390 (D697 to D709): the fake controller side of the new steps of Add a machine (the API asks are in the PORT-LEDGER
// LOOK390 section). One demo world: the machines are the LOOK389 found ones (`scan.ts`) and the fleet's. Nothing is installed.
//   GET  /api/v1/join-plan?os=&arch=           what the join installs and does
//   POST /api/v1/join-codes/ssh                signs in once: the host key is asked first (409 needs_confirmation), a password
//                                              of `wrong` is refused; the typed password is never kept
//   POST /api/v1/join-links { name, os }       a short link; GET /api/v1/join-links/:id reads the wait (it turns green by itself
//                                              about 11 seconds after the link is made)
//   GET  /api/v1/join-pages/:code              what the no-sign-in page shows
//   POST /api/v1/machine-setups, GET /:id, POST /:id/install|restart|later|skip   Get ready (Docker; on Windows WSL 2 and Docker
//                                              and a restart; none on macOS)
//   POST /api/v1/machine-checks, GET /:id, POST /:id/retry   Check: self-test then one real job, about 10 seconds
// Review switch `?check=fail` makes the first real job of the tab fail (retry passes); `?check=reset` clears it.
import type { Mock } from '../fixtures';
import { failure } from '../fixtures';
import type {
  CheckRow,
  JoinLink,
  JoinPage,
  JoinPlan,
  MachineCheck,
  MachineSetup,
  OsName,
} from '../../snap/console/screens/machines/addApi';
import { newJoin } from './core';
import { hostPrintOf } from './scan';

const KEY = 'crsp-proto-check';
const ASKED = new URL(window.location.href).searchParams.get('check');
try {
  if (ASKED === 'reset') window.sessionStorage.removeItem(KEY);
  else if (ASKED === 'fail') window.sessionStorage.setItem(KEY, 'fail');
} catch {
  // No storage: the switch then holds for this load only.
}
const failFirst = (): boolean => {
  try {
    return window.sessionStorage.getItem(KEY) === 'fail';
  } catch {
    return ASKED === 'fail';
  }
};

const CONTROLLER = { name: 'Home lab', address: 'crsp.lan:8443', fingerprint: 'SHA256 A4F2 91CC 07BE' };
const VERSION = '0.1.96';
const SYSTEM: Record<OsName, string> = { linux: 'Linux', macos: 'macOS', windows: 'Windows' };
const JOINED_AS: Record<OsName, string> = { linux: 'linuxsrv', macos: 'macmini', windows: 'winbuild' };
/** The pool's own repository runs the check workflow; the job link opens a sample job page of the prototype. */
const CHECK_JOB = { repo: 'luis-mc/ci-runners-shared-pool', workflow: 'crsp check', to: '/runs/46929870120/jobs/2001' };

const plan = (os: OsName, arch: string): JoinPlan => {
  const a = arch === 'arm64' ? 'arm64' : 'x64';
  return {
    installer: { system: SYSTEM[os], arch: a, version: VERSION, file: `crsp-agent-${os}-${a}${os === 'windows' ? '.exe' : '.sh'}` },
    actions:
      os === 'windows'
        ? [
            'Install the crsp agent as a Windows service (administrator).',
            'Add a firewall rule for the agent to reach the controller. No port is opened inward.',
            'Create a local user the runners work as.',
          ]
        : os === 'macos'
          ? [
              'Install the crsp agent as a launch daemon (sudo).',
              'Create a standard user the runners work as.',
              'Install Tart for macOS jobs, if it is not there.',
            ]
          : [
              'Install the crsp agent as a systemd service (sudo).',
              'Create a user the runners work as, without a login.',
              'Add that user to the docker group, if Docker is there.',
            ],
    runner_types: os === 'windows' ? ['Windows native', 'Linux containers (WSL 2)'] : os === 'macos' ? ['macOS in Tart'] : ['Linux containers'],
    controller: CONTROLLER,
  };
};

// Join links
const links = new Map<string, { link: JoinLink; at: number }>();
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let linkSeq = 0;
const codeNext = (): string => {
  if (linkSeq++ === 0) return '7KQ-2MD';
  const pick = () => ALPHA[Math.floor(Math.random() * ALPHA.length)] ?? 'A';
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
};
const linkNow = (rec: { link: JoinLink; at: number }): JoinLink => {
  const age = Date.now() - rec.at;
  const progress: JoinLink['progress'] = age > 11000 ? 'ready' : age > 9000 ? 'runners_ready' : age > 6000 ? 'connected' : 'waiting';
  const state: JoinLink['state'] = age > 11000 ? 'joined' : age > 6000 ? 'installing' : age > 3500 ? 'opened' : 'waiting';
  return { ...rec.link, state, progress, ...(state === 'joined' ? { machine_id: JOINED_AS[rec.link.os] } : {}) };
};

// Get ready
interface SetupRec {
  id: string;
  name: string;
  os: OsName;
  installAt?: number;
  restartAt?: number;
  later?: boolean;
  skipped?: boolean;
}
const setups = new Map<string, SetupRec>();
const INSTALL_MS = 5500;
const RESTART_MS = 6500;
function setupNow(r: SetupRec): MachineSetup {
  const win = r.os === 'windows';
  const names = win ? [['wsl2', 'WSL 2'], ['docker', 'Docker in WSL 2']] : r.os === 'macos' ? [['tart', 'Tart for macOS jobs']] : [['docker', 'Docker engine']];
  const make = (state: MachineSetup['items'][number]['state']): MachineSetup['items'] =>
    names.map(([id, name]) => ({ id: id ?? '', name: name ?? '', state }));
  const base = { id: r.id, machine_name: r.name, ...(win ? { signed_in: 'Anna' } : {}) };
  if (r.os === 'macos') return { ...base, phase: 'ready', items: make('ready') };
  if (r.skipped) return { ...base, phase: 'skipped', items: make('missing') };
  if (r.installAt === undefined) return { ...base, phase: 'asking', items: make('missing') };
  const aged = Date.now() - r.installAt;
  if (aged < INSTALL_MS) return { ...base, phase: 'installing', items: make('installing') };
  if (!win) return { ...base, phase: 'ready', items: make('ready') };
  if (r.restartAt !== undefined) {
    return Date.now() - r.restartAt < RESTART_MS
      ? { ...base, phase: 'restarting', items: make('restart') }
      : { ...base, phase: 'ready', items: make('ready') };
  }
  return { ...base, phase: r.later ? 'later' : 'needs_restart', items: make('restart') };
}

// Check
interface CheckRec {
  id: string;
  name: string;
  at: number;
  attempt: number;
}
const checks = new Map<string, CheckRec>();
const SELF = [1200, 2800, 4500];
const REAL_END = 10000;
const FAIL_AT = 8500;
function checkNow(r: CheckRec): MachineCheck {
  const age = Date.now() - r.at;
  const fails = failFirst() && r.attempt === 1;
  const names = ['The agent is connected', 'A runner is registered with GitHub', 'A tiny job ran on the machine'];
  const rows: CheckRow[] = names.map((name, i) => ({
    name,
    status: age >= (SELF[i] ?? 0) ? 'done' : age >= (SELF[i - 1] ?? 0) ? 'active' : 'later',
  }));
  const real = 'A real GitHub job ran on the machine';
  let state: MachineCheck['state'] = 'running';
  let problem: string | undefined;
  if (age >= REAL_END && !fails) {
    state = 'passed';
    rows.push({ name: real, status: 'done', detail: `${CHECK_JOB.workflow} passed in ${CHECK_JOB.repo}` });
  } else if (age >= FAIL_AT && fails) {
    state = 'failed';
    problem = `GitHub did not hand the job to ${r.name} within 60 seconds. Check that its runner shows as online in GitHub, then check again.`;
    rows.push({ name: real, status: 'failed', detail: 'The job never started' });
  } else if (age >= SELF[2]!) {
    rows.push({
      name: real,
      status: 'active',
      detail: age >= 6500 ? `Running ${CHECK_JOB.workflow} on ${r.name}` : `Waiting for GitHub to hand the job to ${r.name}`,
    });
  } else rows.push({ name: real, status: 'later' });
  return { id: r.id, state, rows, job: CHECK_JOB, ...(problem ? { problem } : {}) };
}

export function installJoin(mock: Mock): void {
  let n = 0;
  mock
    .on('GET', '/api/v1/join-plan', (c: { query: URLSearchParams }) =>
      plan((c.query.get('os') as OsName) ?? 'linux', c.query.get('arch') ?? 'amd64'),
    )
    .on(
      'POST',
      '/api/v1/join-codes/ssh',
      (c: { body?: { host?: string; password?: string; user?: string; identity?: string; host_fingerprint?: string } }) => {
        const b = c.body ?? {};
        const key = hostPrintOf(b.host ?? '');
        if (b.host_fingerprint !== key)
          return failure(409, 'needs_confirmation', 'Confirm the host key first.', [{ kind: 'ssh_print', id: b.host ?? '', text: key }]);
        if (b.password === 'wrong')
          return failure(401, 'sign_in_failed', 'The user or password was not accepted by the machine.');
        return newJoin();
      },
    )
    .on('POST', '/api/v1/join-links', (c: { body?: { name?: string; os?: OsName } }) => {
      const os = c.body?.os ?? 'windows';
      const code = codeNext();
      const link: JoinLink = {
        id: `jl-${++n}`,
        code,
        url: `https://${CONTROLLER.address}/add/${code}`,
        name: c.body?.name ?? 'New machine',
        os,
        expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
        fingerprint: CONTROLLER.fingerprint,
        state: 'waiting',
        progress: 'waiting',
      };
      links.set(link.id, { link, at: Date.now() });
      return link;
    })
    .on('GET', '/api/v1/join-links/:id', (_c: unknown, p: Record<string, string>) => {
      const rec = links.get(p.id ?? '');
      return rec ? linkNow(rec) : failure(404, 'not_found', 'No such link');
    })
    .on('GET', '/api/v1/join-pages/:code', (_c: unknown, p: Record<string, string>) => {
      const rec = [...links.values()].find((x) => x.link.code === p.code);
      // The demo knows 7KQ-2MD (the first link of a visit, OFFICE-PC) even before one is made, so the page can be opened by hand.
      if (!rec && p.code !== '7KQ-2MD') return failure(404, 'not_found', 'No such link');
      const expired = rec ? Date.parse(rec.link.expires_at) < Date.now() : false;
      const page: JoinPage = {
        name: rec?.link.name ?? 'OFFICE-PC',
        controller: CONTROLLER.name,
        fingerprint: CONTROLLER.fingerprint,
        expired,
        installers: [
          { os: 'windows', arch: 'x64', system: 'Windows, Intel or AMD', file: 'crsp-agent-windows-x64.exe', size: '41 MB' },
          { os: 'windows', arch: 'arm64', system: 'Windows, ARM', file: 'crsp-agent-windows-arm64.exe', size: '39 MB' },
          { os: 'macos', arch: 'arm64', system: 'macOS, Apple silicon', file: 'crsp-agent-macos-arm64.pkg', size: '37 MB' },
          { os: 'linux', arch: 'x64', system: 'Linux, Intel or AMD', file: 'crsp-agent-linux-x64.sh', size: '36 MB' },
          { os: 'linux', arch: 'arm64', system: 'Linux, ARM', file: 'crsp-agent-linux-arm64.sh', size: '35 MB' },
        ],
      };
      return page;
    })
    .on('POST', '/api/v1/machine-setups', (c: { body?: { name?: string; os?: OsName } }) => {
      const rec: SetupRec = { id: `ms-${++n}`, name: c.body?.name ?? 'New machine', os: c.body?.os ?? 'linux' };
      setups.set(rec.id, rec);
      return setupNow(rec);
    })
    .on('GET', '/api/v1/machine-setups/:id', (_c: unknown, p: Record<string, string>) => {
      const rec = setups.get(p.id ?? '');
      return rec ? setupNow(rec) : failure(404, 'not_found', 'No such setup');
    })
    .on('POST', '/api/v1/machine-setups/:id/:act', (_c: unknown, p: Record<string, string>) => {
      const rec = setups.get(p.id ?? '');
      if (!rec) return failure(404, 'not_found', 'No such setup');
      if (p.act === 'install') rec.installAt = Date.now();
      else if (p.act === 'restart') rec.restartAt = Date.now();
      else if (p.act === 'later') rec.later = true;
      else if (p.act === 'skip') rec.skipped = true;
      return setupNow(rec);
    })
    .on('POST', '/api/v1/machine-checks', (c: { body?: { name?: string } }) => {
      const rec: CheckRec = { id: `mc-${++n}`, name: c.body?.name ?? 'New machine', at: Date.now(), attempt: 1 };
      checks.set(rec.id, rec);
      return checkNow(rec);
    })
    .on('GET', '/api/v1/machine-checks/:id', (_c: unknown, p: Record<string, string>) => {
      const rec = checks.get(p.id ?? '');
      return rec ? checkNow(rec) : failure(404, 'not_found', 'No such check');
    })
    .on('POST', '/api/v1/machine-checks/:id/retry', (_c: unknown, p: Record<string, string>) => {
      const rec = checks.get(p.id ?? '');
      if (!rec) return failure(404, 'not_found', 'No such check');
      rec.at = Date.now();
      rec.attempt += 1;
      return checkNow(rec);
    });
}
