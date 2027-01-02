// LOOK463 (owner D825), CRSP839 (owner D826, D827): the machine's Components tab: what the machine needs to run its systems, what is installed,
// stopped, missing or not needed. Every row has its own action (Set up, Start Docker on a stopped Docker); there is no single "set up all"
// button, because a person may want only some components. A component no runner rule on this machine needs is a calm "Not needed" row,
// never an issue, and keeps a plain "Set up". Shared parts only: Pane, Table, Status, Tag, Button / LinkButton, Text. The words are
// `COMPONENT_WORDS` (content.md, "Components tab, LOOK463" and "Components tab rows, CRSP839").
// The rows come from what the agent reports (`Machine.backends`, `Machine.agent_version`); nothing is invented.
import {
  Button,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  Table,
  Tag,
  Text,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { errorText, unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useVersion } from '../../../../live/LiveProvider';
import { readyAddress } from '../../../dependencies/ReadyDoor';
import { findingId, fixAction, useFixes, type Finding } from '../../../doctor/fixClient';
import { COMPONENT_WORDS as W } from '../../../runnermodel/words';
import { machineTabPath } from '../../common/paths';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/**
 * CRSP839 (D827): what the runner rules of a machine need. Linux containers need Docker (and WSL 2 on Windows): the rule is the
 * jobs model's `linux_containers` (on unless the person turned it off). A Windows VM, a macOS VM (Tart) needs the backend its runners
 * use. Git, the runner app and the agent are always needed.
 */
export interface ComponentRules {
  linuxContainers: boolean;
  /** The backends the machine's runners use (`Runner.backend`). */
  backends: readonly string[];
}

/** The rules of a machine from its jobs model and its runners; undefined while the model is not read (then `allowed` stands in). */
export function rulesOf(
  model: Pick<Schemas['MachineJobsModel'], 'linux_containers'> | undefined,
  runners: readonly Pick<Runner, 'backend'>[],
): ComponentRules | undefined {
  return model
    ? {
        linuxContainers: model.linux_containers,
        backends: [...new Set(runners.map((r) => r.backend))],
      }
    : undefined;
}

/** The rules of each machine of a list (the Machines page counts issues for all of them with the one rule of the machine page). */
export function useMachineRules(
  machines: readonly Pick<Machine, 'id'>[],
  runners: readonly Pick<Runner, 'backend' | 'machine_id'>[],
): ReadonlyMap<string, ComponentRules> {
  const client = useClient();
  const mv = useVersion('machines');
  const ids = machines.map((m) => m.id).join(',');
  const models = useLoad(
    async () =>
      Promise.all(
        ids
          .split(',')
          .filter(Boolean)
          .map(async (machineId) => {
            try {
              return [
                machineId,
                await unwrap(
                  client.GET('/api/v1/machines/{machineId}/jobs-model', {
                    params: { path: { machineId } },
                  }),
                ),
              ] as const;
            } catch {
              return undefined;
            }
          }),
      ),
    [client, ids, mv],
  ).result;
  const out = new Map<string, ComponentRules>();
  if (models.state === 'ready')
    for (const x of models.data) {
      if (!x) continue;
      const r = rulesOf(
        x[1],
        runners.filter((o) => o.machine_id === x[0]),
      );
      if (r) out.set(x[0], r);
    }
  return out;
}

/**
 * `stopped`: Docker is on the machine but not running; `silent`: another program is there but does not answer (CRSP829);
 * `current` and `outdated` (CRSP848): Git and the runner app, up to date or with a newer version out.
 */
export type ComponentState =
  | 'installed'
  | 'running'
  | 'stopped'
  | 'missing'
  | 'silent'
  | 'notneeded'
  | 'current'
  | 'outdated';
export interface MachineComponent {
  id: string;
  name: string;
  state: ComponentState;
  /** The version the agent reported, or empty when it reported none (never a word standing in for one). */
  version: string;
  /** What needs it: "Linux containers need WSL 2 and Docker engine." */
  needs: string;
  /** Why it is missing, when it is. */
  why?: string;
  /** The system a Set up of this row prepares (the Get-ready wizard of that system). */
  system: 'linux' | 'windows' | 'macos';
}

type Versions = NonNullable<Schemas['HealthVersions']['components']>;

/**
 * CRSP848: the programs crsp can update. `git` and `runner_app` come from the agent's health report (`HealthVersions.components`);
 * a program the agent did not find has no row. A newer version is only offered when the controller says `update_available`.
 */
export const UPDATABLE = ['git', 'runner_app'] as const;
export type UpdatableId = (typeof UPDATABLE)[number];

/** The components of one machine, from what the agent reports. Pure: no request. */
export function componentsOf(
  m: Pick<Machine, 'os' | 'backends' | 'agent_version'>,
  rules?: ComponentRules,
  versions?: Versions,
): MachineComponent[] {
  const out: MachineComponent[] = [];
  const row = (
    id: string,
    name: string,
    needs: string,
    system: MachineComponent['system'],
  ): void => {
    const x = m.backends.find((b) => b.name === id);
    if (!x) return;
    const ok = x.present && x.usable;
    // CRSP839 (D827): needed = a runner rule here needs it; before the rules are read, the controller's allowed list stands in.
    const needed = rules
      ? id === 'docker' || id === 'wsl2'
        ? rules.linuxContainers
        : rules.backends.includes(id)
      : x.allowed;
    const state: ComponentState = ok
      ? id === 'docker'
        ? 'running'
        : 'installed'
      : !needed
        ? 'notneeded'
        : !x.present
          ? 'missing'
          : id === 'docker'
            ? 'stopped'
            : 'silent';
    out.push({
      id,
      name,
      needs,
      system,
      state,
      version: ok || x.present ? (x.version ?? '') : '',
      ...(ok
        ? {}
        : {
            why:
              state === 'notneeded'
                ? W.notNeededWhy(name)
                : state === 'stopped'
                  ? W.stoppedWhy
                  : (x.reason ?? (x.present ? W.silentWhy : W.missingWhy)),
          }),
    });
  };
  if (m.os === 'windows') {
    const linux = W.needsLinux(`${W.wsl2} and ${W.docker}`);
    row('wsl2', W.wsl2, linux, 'linux');
    row('docker', W.docker, linux, 'linux');
    row('hyperv', W.hyperv, W.needsWindowsVm, 'windows');
  } else if (m.os === 'macos') {
    row('tart', W.tart, W.needsMacVm, 'macos');
    row('docker', W.docker, W.needsLinux(W.docker), 'linux');
  } else {
    row('docker', W.docker, W.needsLinux(W.docker), 'linux');
    row('kvm', W.kvm, W.needsWindowsVm, 'windows');
  }
  if (m.agent_version)
    out.push({
      id: 'agent',
      name: W.agent,
      needs: W.needsAll,
      system: 'linux',
      state: 'installed',
      version: m.agent_version,
    });
  const system: MachineComponent['system'] =
    m.os === 'windows' ? 'windows' : m.os === 'macos' ? 'macos' : 'linux';
  for (const v of versions ?? []) {
    if (!v.installed_version) continue;
    out.push({
      id: v.name,
      name: v.name === 'git' ? W.git : W.runnerApp,
      needs: W.needsAll,
      system,
      state: v.update_available ? 'outdated' : 'current',
      version: v.installed_version,
      ...(v.update_available && v.latest_version
        ? { why: W.newerWhy(v.latest_version) }
        : v.name === 'git' && v.from_distribution
          ? { why: W.gitFromDistribution(v.latest_version ?? v.installed_version) }
          : {}),
    });
  }
  return out;
}

/** The ones that block something: missing, stopped or not answering. A component nothing here uses ("Not needed") never counts (D826). */
export const wantedOf = (list: readonly MachineComponent[]): MachineComponent[] =>
  list.filter(
    (c) => c.state === 'missing' || c.state === 'stopped' || c.state === 'silent',
  );

const STATUS = {
  installed: 'ok',
  running: 'ok',
  stopped: 'failed',
  missing: 'failed',
  silent: 'failed',
  notneeded: 'off',
  current: 'ok',
  outdated: 'waiting',
} as const;

/** The one button of a row. It acts on this component only and says what it does while it works. */
function RowAction({
  c,
  m,
  admin,
  why,
  start,
  update,
}: {
  c: MachineComponent;
  m: Machine;
  admin: boolean;
  why: string | undefined;
  /** The Doctor's fix that starts the engine, when the Doctor has one for this machine. */
  start: { run: () => void; busy: boolean } | undefined;
  /** CRSP848, CRSP937: the update of each program, a press. */
  update: {
    runnerApp: { run: () => void; busy: boolean };
    git: { run: () => void; busy: boolean };
  };
}) {
  if (c.state === 'installed' || c.state === 'running' || c.state === 'current')
    return null;
  if (c.state === 'outdated') {
    if (!admin)
      return (
        <Button disabled reason={why} reasonQuiet>
          {W.update}
        </Button>
      );
    // CRSP937: each program has its own update, a press that says why when it fails (runner app: runners R5.38; Git: machines R5.11).
    const one = c.id === 'git' ? update.git : update.runnerApp;
    return (
      <Button busy={one.busy} busyLabel={W.updateBusy} onPress={one.run}>
        {W.update}
      </Button>
    );
  }
  const stopped = c.state === 'stopped';
  const label = stopped ? W.startDocker : W.setUp;
  // Docker cannot be set up before WSL 2 is on (Windows), so its button says so instead of failing.
  const blocked =
    c.id === 'docker' &&
    c.state === 'missing' &&
    m.os === 'windows' &&
    m.backends.some((b) => b.name === 'wsl2' && !b.usable);
  if (!admin || blocked)
    return (
      <Button disabled reason={!admin ? why : W.dockerNeedsWsl} reasonQuiet>
        {label}
      </Button>
    );
  if (stopped && start)
    return (
      <Button busy={start.busy} busyLabel={W.startDockerBusy} onPress={start.run}>
        {label}
      </Button>
    );
  return (
    <LinkButton
      to={readyAddress(m.id, c.system, 'ephemeral', machineTabPath(m.id, 'components'))}
    >
      {label}
    </LinkButton>
  );
}

export function MachineComponents({
  m,
  admin,
  why,
  rules,
  findings = [],
  versions,
  reload,
}: {
  m: Machine;
  admin: boolean;
  why: string | undefined;
  rules?: ComponentRules | undefined;
  /** The Doctor's findings about this machine: the one that offers "start the container engine" is the Start Docker row's action. */
  findings?: readonly Finding[];
  /** CRSP848: Git and the runner app of the machine's health report, with whether a newer version is out. */
  versions?: Versions | undefined;
  reload?: () => void;
}) {
  const client = useClient();
  const list = componentsOf(m, rules, versions);
  // CRSP848: the runner app update. While it runs the button is busy; a refusal or a failed runner says why under the table.
  const [updating, setUpdating] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string>();
  const [updateDone, setUpdateDone] = useState<string>();
  const runUpdate = (): void => {
    setUpdating(true);
    setUpdateMessage(undefined);
    setUpdateDone(undefined);
    void unwrap(
      client.POST('/api/v1/machines/{machineId}/runner-app/update', {
        params: { path: { machineId: m.id } },
      }),
    )
      .then((r) => {
        const bad = r.results.find((x) => x.status === 'failed');
        const waits = r.results.find((x) => x.status !== 'updated');
        setUpdateMessage(
          bad
            ? W.updateFailed(
                `${W.runnerApp} of ${bad.runner}`,
                bad.reason ?? W.updateNoReason,
              )
            : waits
              ? W.updateWaiting(waits.runner)
              : undefined,
        );
      })
      .catch((e: unknown) => setUpdateMessage(W.updateFailed(W.runnerApp, errorText(e))))
      .finally(() => {
        setUpdating(false);
        reload?.();
      });
  };
  // CRSP937: Git's update is a press too. A failure (the machine still takes jobs, the package manager said no) shows its real text.
  const [updatingGit, setUpdatingGit] = useState(false);
  const runGitUpdate = (): void => {
    setUpdatingGit(true);
    setUpdateMessage(undefined);
    setUpdateDone(undefined);
    void unwrap(
      client.POST('/api/v1/machines/{machineId}/git/update', {
        params: { path: { machineId: m.id } },
      }),
    )
      .then((r) => {
        if (r.ok) setUpdateDone(W.updateGitDone(r.version ?? ''));
        else setUpdateMessage(W.updateFailed(W.git, r.reason ?? W.updateNoReason));
      })
      .catch((e: unknown) => setUpdateMessage(W.updateFailed(W.git, errorText(e))))
      .finally(() => {
        setUpdatingGit(false);
        reload?.();
      });
  };
  const update = {
    runnerApp: { run: runUpdate, busy: updating },
    git: { run: runGitUpdate, busy: updatingGit },
  };
  const wanted = wantedOf(list);
  const fixes = useFixes(() => reload?.());
  const engine = findings.find(
    (f) =>
      f.check === 'machine.engine' &&
      f.subject.kind === 'machine' &&
      f.subject.id === m.id &&
      fixAction(f) === 'start_engine',
  );
  const start = engine
    ? {
        run: () => void fixes.start(engine, false),
        busy: fixes.busy,
      }
    : undefined;
  const columns: Column<MachineComponent>[] = [
    { id: 'name', header: W.colName, cell: (c) => <Tag>{c.name}</Tag>, line: 1 },
    {
      id: 'state',
      header: W.colState,
      cell: (c) => <Status kind={STATUS[c.state]} word={W.state[c.state]} />,
      kind: 'fit',
      line: 1,
    },
    {
      id: 'version',
      header: W.colVersion,
      cell: (c) =>
        c.version ||
        (c.state === 'installed' || c.state === 'running' ? W.versionNotReported : ''),
      kind: 'fit',
      line: 2,
    },
    {
      id: 'needs',
      header: W.colNeeds,
      cell: (c) => (c.why ? `${c.needs} ${c.why}` : c.needs),
      grow: 3,
      wrap: true,
      line: 3,
    },
    {
      id: 'action',
      header: W.colAction,
      cell: (c) => (
        <RowAction c={c} m={m} admin={admin} why={why} start={start} update={update} />
      ),
      kind: 'fit',
      line: 1,
    },
  ];
  return (
    <Pane title={W.title} count={list.length}>
      <Stack>
        <Text>
          {wanted.length === 0
            ? W.allReady(m.name)
            : W.someMissing(m.name, wanted.length)}
        </Text>
        {engine && fixes.states[findingId(engine)]?.phase === 'failed' ? (
          <Message tone="problem">
            {fixes.states[findingId(engine)]?.message ?? W.startDockerFailed}
          </Message>
        ) : null}
        {updateMessage ? <Message tone="problem">{updateMessage}</Message> : null}
        {updateDone ? <Text>{updateDone}</Text> : null}
        <Table
          caption={W.caption(m.name)}
          columns={columns}
          rows={list}
          rowKey={(c) => c.id}
          rowLabel={(c) => c.name}
          fold="lines"
        />
      </Stack>
    </Pane>
  );
}
