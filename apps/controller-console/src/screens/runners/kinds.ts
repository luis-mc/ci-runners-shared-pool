// Which runner kinds a machine offers for a system, and which one Add runners preselects (runners R5.91,
// R5.92; owner decisions D93, D94(b)). Pure functions, so the words and the rules are tested without a screen.
import type { Schemas } from '../../api/api';
import type { Repository } from '../repositories/plans';
import { readyAddress } from '../dependencies/ReadyDoor';

type OS = Schemas['OS'];
type Machine = Schemas['Machine'];
export type Kind = Schemas['RunnerKind'];

export const KIND_NAMES: Record<Kind, string> = {
  persistent: 'Persistent',
  ephemeral: 'Ephemeral',
};

/** CRSP928 (D296): a Windows VM runner is a fresh virtual machine for every job, so its kind reads "Ephemeral VM". */
export function kindWord(r: { kind: Kind; backend: string }): string {
  return r.backend === 'hyperv' && r.kind === 'ephemeral'
    ? 'Ephemeral VM'
    : KIND_NAMES[r.kind];
}

/** The Type a runner page shows says the same isolation word as the list (CRSP786): "Persistent, container". */
export function typeText(r: { kind: Kind; isolation: string }): string {
  return r.isolation === r.kind
    ? KIND_NAMES[r.kind]
    : `${KIND_NAMES[r.kind]}, ${r.isolation}`;
}

export const KIND_HELP: Record<Kind, string> = {
  persistent: 'Keeps its tools and caches between jobs. Starts jobs faster.',
  ephemeral:
    'A fresh container for every job. Nothing carries over. Recommended for public repositories.',
};

export const OS_WORD: Record<OS, string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
};

export const PERSISTENT_ELSEWHERE = (machineOs: OS, os: OS): string =>
  `Persistent runners run on the machine itself, and this ${OS_WORD[machineOs]} machine cannot run a persistent ${OS_WORD[os]} runner there. ${OS_WORD[os]} runners on this machine are ephemeral.`;

function container(m: Machine): Machine['backends'][number] | undefined {
  return m.backends.find((b) => b.name === 'docker');
}

/** The container backend is there, works and is allowed on the machine (machines R5.27). */
export function containerReady(m: Machine): boolean {
  const b = container(m);
  return b !== undefined && b.usable && b.allowed;
}

function containerWhy(m: Machine): string {
  const b = container(m);
  return b && b.allowed
    ? 'which does not work on this machine'
    : 'which is not allowed on this machine';
}

/** A kind the machine cannot run for the system has its reason; one it can run has none. */
export function kindReasons(
  m: Machine | undefined,
  os: OS,
): Record<Kind, string | undefined> {
  if (!m) return { persistent: undefined, ephemeral: undefined };
  const crosses = m.os !== os;
  const ready = containerReady(m);
  let ephemeral: string | undefined;
  if (os !== 'linux') {
    ephemeral = `Ephemeral runners are not available for ${OS_WORD[os]} yet. ${OS_WORD[os]} runners are persistent.`;
  } else if (!ready) {
    ephemeral = `Ephemeral needs the container backend, ${containerWhy(m)}.`;
  }
  // OPS87 (runners R5.93, R5.139): Persistent is offered on the machine itself and, for Linux on a Windows
  // machine, as a long-lived container when the container backend is ready. A WSL2 distro, a Hyper-V VM or a
  // macOS VM is not offered; those places use ephemeral runners.
  let persistent: string | undefined;
  if (crosses && m.os === 'windows' && os === 'linux' && m.container_os === 'linux') {
    persistent = ready
      ? undefined
      : `Persistent Linux runners on this Windows machine need the container backend, ${containerWhy(m)}.`;
  } else if (crosses) {
    persistent = PERSISTENT_ELSEWHERE(m.os, os);
  }
  return { persistent, ephemeral };
}

type Visible = Pick<Repository, 'visibility' | 'pool_on'>;

/** D94(b): Ephemeral while any public repository uses the pool, else Persistent. */
export function preferredKind(repos: readonly Visible[]): Kind {
  return repos.some((r) => r.visibility === 'public' && r.pool_on)
    ? 'ephemeral'
    : 'persistent';
}

export interface KindChoice {
  kind: Kind;
  /** The one line that says why this kind stands chosen, when the user did not pick it. */
  line: string | undefined;
  reasons: Record<Kind, string | undefined>;
  /** Neither kind can run here. */
  none: boolean;
}

/** The kind that stands: the user's pick if the machine offers it, else the D94(b) default or the other kind. */
export function chooseKind(
  m: Machine | undefined,
  os: OS,
  repos: readonly Visible[],
  picked: Kind | undefined,
): KindChoice {
  const reasons = kindReasons(m, os);
  const none = Boolean(reasons.persistent && reasons.ephemeral);
  if (picked && !reasons[picked]) {
    return { kind: picked, line: undefined, reasons, none };
  }
  const want = preferredKind(repos);
  const other: Kind = want === 'ephemeral' ? 'persistent' : 'ephemeral';
  if (!reasons[want]) {
    return {
      kind: want,
      line:
        want === 'ephemeral'
          ? 'Ephemeral is chosen because a public repository uses the pool.'
          : 'Persistent is chosen because no public repository uses the pool.',
      reasons,
      none,
    };
  }
  return {
    kind: other,
    line: none
      ? undefined
      : `${KIND_NAMES[other]} is chosen because ${KIND_NAMES[want]} is not offered here.`,
    reasons,
    none,
  };
}

/** A reason ends with a full stop, so words can follow it. */
export function sentence(text: string): string {
  const t = oneStop(text);
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** A text that ends in two full stops ends in one: a reason that already ends in a stop is never stopped again (OPS87). */
export function oneStop(text: string): string {
  return text.trim().replace(/\.{2,}$/, '.');
}

/** The raw text of a failed storage step of a Linux runner on a Windows machine (the pool volumes), or the plain
 * sentence the controller already made of it (CRSP635). */
export function isStorageProblem(text: string | undefined): boolean {
  return /pool volumes|prepare its storage|Bad message|chown/i.test(text ?? '');
}

/** What the Problem box of a failed add says: one plain sentence and the one next action (runners R5.202, R5.201).
 * The raw text stays in the Command log. A storage failure names the machine and has no next text: its button is the
 * action. The old advice to remove the runner and fix the cause is never part of it. */
export function plainProblem(
  raw: string | undefined,
  machineName?: string,
): { what: string; next: string } {
  const text = (raw ?? '').trim();
  if (!text) return { what: 'A step failed.', next: '' };
  const other = /Windows service (\S+) belongs to another program/.exec(text);
  if (other) {
    return {
      what: `The Windows service ${other[1]} belongs to another program, so crsp left it alone.`,
      next: 'Add the runner again with another name.',
    };
  }
  if (/still marked for deletion/i.test(text)) {
    return {
      what: 'Windows is still removing an old runner service with this name.',
      next: 'Close the Services window, wait a minute, then add the runner again.',
    };
  }
  if (/service[^.]*already exists/i.test(text)) {
    return {
      what: 'Windows already had a runner service with this name.',
      next: 'Add the runner again; crsp removes its own old service first.',
    };
  }
  if (isStorageProblem(text)) {
    return {
      what: `crsp could not prepare its storage for Linux runners on ${machineName ?? 'the machine'}.`,
      next: '',
    };
  }
  const failed = /was added but is failed:\s*(.+)$/is.exec(text);
  const reason = (failed?.[1] ?? text)
    .replace(/\.?\s*It stays in Runners as failed;.*$/is, '')
    .replace(
      /\.?\s*Open Runners, remove it, fix the cause,? then add it again\.?$/is,
      '',
    );
  return {
    what: sentence(reason),
    next: 'A failed runner stays in Runners with its reason. Open Runners to see it, then add it again.',
  };
}

/** Backends that run a runner in a container: they need the machine's container engine (CRSP665). */
const ENGINE_BACKENDS: readonly string[] = ['docker', 'podman', 'nerdctl'];

/** The words and the address of the real cause when an offline container runner sits on a machine that is online
 * but whose container engine does not answer (the agent reports no container OS). `undefined` for any other row. */
export function engineCause(
  r: Pick<
    Schemas['Runner'],
    'state' | 'backend' | 'machine_id' | 'machine_name' | 'os' | 'kind'
  >,
  machines: readonly Pick<Schemas['Machine'], 'id' | 'online' | 'container_os'>[],
): { words: string; to: string } | undefined {
  if (r.state !== 'offline' || !ENGINE_BACKENDS.includes(r.backend)) return undefined;
  const m = machines.find((x) => x.id === r.machine_id);
  if (!m || !m.online || m.container_os) return undefined;
  return {
    words: `The container engine on ${r.machine_name} does not answer.`,
    // The runner's own system and kind go on to the wizard; Continue leads back to Runners (CRSP711).
    to: readyAddress(r.machine_id, r.os, r.kind, '/pool/runners'),
  };
}

/** LOOK327 (owner): the state of a runner as Setup says it, the management word: a runner that is idle or busy is online. */
export function stateWord(state: Schemas['Runner']['state']): string {
  return state === 'idle' || state === 'busy' ? 'online' : state.replace('_', ' ');
}
