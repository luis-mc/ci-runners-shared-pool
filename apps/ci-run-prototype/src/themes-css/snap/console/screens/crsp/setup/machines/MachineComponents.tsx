// LOOK463 (owner D825): the machine's Components tab: what the machine needs to run its systems, what is installed, what is missing and
// what needs an update, with one primary action, "Set up what's missing", which is the existing Get-ready wizard (it brings the person back here).
// Shared parts only: Pane, Table, Status, Button / LinkButton, Text. The words are `COMPONENT_WORDS` (content.md, "Runner words, LOOK463").
import {
  Button,
  LinkButton,
  Pane,
  Stack,
  Status,
  Table,
  Tag,
  Text,
  type Column,
} from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { readyAddress } from '../../../dependencies/ReadyDoor';
import { COMPONENT_WORDS as W } from '../../../runnermodel/words';
import { machineTabPath } from '../../common/paths';

type Machine = Schemas['Machine'];

export type ComponentState = 'installed' | 'missing' | 'update';
export interface MachineComponent {
  id: string;
  name: string;
  state: ComponentState;
  version: string;
  /** What needs it: "Linux containers need WSL 2 + Docker". */
  needs: string;
  /** Why it is missing, when it is. */
  why?: string;
}

/** The newer Git the demo's Raspberry Pi 5 does not have yet: the one "Needs update" row of the demo world. */
const OLD_GIT: Record<string, string> = { rpi5: '2.39.5' };

/** The components of one machine, from what the agent reports (`Machine.backends`) and the tools every machine has. Pure: no request. */
export function componentsOf(
  m: Pick<Machine, 'id' | 'os' | 'backends'>,
): MachineComponent[] {
  const b = (name: string) => m.backends.find((x) => x.name === name);
  const out: MachineComponent[] = [];
  const row = (id: string, name: string, needs: string, name2: string = id): void => {
    const x = b(name2);
    if (!x) return;
    out.push({
      id,
      name,
      needs,
      state: x.usable ? 'installed' : 'missing',
      version: x.version ?? W.noVersion,
      ...(x.usable ? {} : { why: x.reason ?? W.missingWhy }),
    });
  };
  if (m.os === 'windows') {
    row('wsl2', W.wsl2, W.needsLinux(W.wsl2 + ' + ' + W.docker));
    row('docker', W.docker, W.needsLinux(W.wsl2 + ' + ' + W.docker));
    row('hyperv', W.hyperv, W.needsWindowsVm);
  } else if (m.os === 'macos') {
    row('tart', W.tart, W.needsMacVm);
    row('docker', W.docker, W.needsLinux(W.docker));
  } else {
    row('docker', W.docker, W.needsLinux(W.docker));
    row('kvm', W.kvm, W.needsWindowsVm);
  }
  const git = OLD_GIT[m.id];
  out.push({
    id: 'git',
    name: W.git,
    needs: W.needsAll,
    state: git ? 'update' : 'installed',
    version: git ?? '2.47.1',
    ...(git ? { why: W.gitOld } : {}),
  });
  out.push({
    id: 'runner-app',
    name: W.runnerApp,
    needs: W.needsAll,
    state: 'installed',
    version: '2.321.0',
  });
  out.push({
    id: 'agent',
    name: W.agent,
    needs: W.needsAll,
    state: 'installed',
    version: '0.1.108',
  });
  return out;
}

/** The ones that block something: missing, or too old. */
export const wantedOf = (list: readonly MachineComponent[]): MachineComponent[] =>
  list.filter((c) => c.state !== 'installed');

export function MachineComponents({
  m,
  admin,
  why,
}: {
  m: Machine;
  admin: boolean;
  why: string | undefined;
}) {
  const list = componentsOf(m);
  const wanted = wantedOf(list);
  const columns: Column<MachineComponent>[] = [
    { id: 'name', header: W.colName, cell: (c) => <Tag>{c.name}</Tag>, line: 1 },
    {
      id: 'state',
      header: W.colState,
      cell: (c) => (
        <Status
          kind={
            c.state === 'installed' ? 'ok' : c.state === 'missing' ? 'failed' : 'waiting'
          }
          word={W.state[c.state]}
        />
      ),
      kind: 'fit',
      line: 1,
    },
    { id: 'version', header: W.colVersion, cell: (c) => c.version, kind: 'fit', line: 2 },
    {
      id: 'needs',
      header: W.colNeeds,
      cell: (c) => (c.why ? `${c.needs} ${c.why}` : c.needs),
      grow: 3,
      wrap: true,
      line: 3,
    },
  ];
  return (
    <Pane
      title={W.title}
      count={list.length}
      actions={
        wanted.length > 0 && admin ? (
          <LinkButton
            kind="primary"
            to={readyAddress(
              m.id,
              m.os === 'windows' ? 'windows' : m.os === 'macos' ? 'macos' : 'linux',
              'ephemeral',
              machineTabPath(m.id, 'components'),
            )}
          >
            {W.setUp}
          </LinkButton>
        ) : (
          <Button
            kind="primary"
            disabled
            reason={admin ? W.nothingMissing : why}
            reasonQuiet
          >
            {W.setUp}
          </Button>
        )
      }
    >
      <Stack>
        <Text>
          {wanted.length === 0
            ? W.allReady(m.name)
            : W.someMissing(m.name, wanted.length)}
        </Text>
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
