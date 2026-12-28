// LOOK463 (owner D825): the machine's Components tab: what the machine needs to run its systems, what is installed and what is missing,
// with one action, "Set up what's missing" (not a primary: a resource page has none, UX-4), which is the existing Get-ready wizard (it brings the person back here).
// The rows come from what the agent reports (`Machine.backends`, `Machine.agent_version`); nothing is invented. Shared parts only:
// Pane, Table, Status, Tag, Button / LinkButton, Text. The words are `COMPONENT_WORDS` (content.md, "Components tab, LOOK463").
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
} from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { readyAddress } from '../../../dependencies/ReadyDoor';
import { COMPONENT_WORDS as W } from '../../../runnermodel/words';
import { machineTabPath } from '../../common/paths';

type Machine = Schemas['Machine'];

/** `silent`: the program is on the machine but does not answer (CRSP829); `missing` only when it is truly absent. */
export type ComponentState = 'installed' | 'missing' | 'silent';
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
}

/** The components of one machine, from what the agent reports. Pure: no request. */
export function componentsOf(
  m: Pick<Machine, 'os' | 'backends' | 'agent_version'>,
): MachineComponent[] {
  const out: MachineComponent[] = [];
  const row = (id: string, name: string, needs: string): void => {
    const x = m.backends.find((b) => b.name === id);
    if (!x) return;
    const ok = x.present && x.usable;
    out.push({
      id,
      name,
      needs,
      state: ok ? 'installed' : x.present ? 'silent' : 'missing',
      version: ok || x.present ? (x.version ?? '') : '',
      ...(ok ? {} : { why: x.reason ?? (x.present ? W.silentWhy : W.missingWhy) }),
    });
  };
  if (m.os === 'windows') {
    const linux = W.needsLinux(`${W.wsl2} and ${W.docker}`);
    row('wsl2', W.wsl2, linux);
    row('docker', W.docker, linux);
    row('hyperv', W.hyperv, W.needsWindowsVm);
  } else if (m.os === 'macos') {
    row('tart', W.tart, W.needsMacVm);
    row('docker', W.docker, W.needsLinux(W.docker));
  } else {
    row('docker', W.docker, W.needsLinux(W.docker));
    row('kvm', W.kvm, W.needsWindowsVm);
  }
  if (m.agent_version)
    out.push({
      id: 'agent',
      name: W.agent,
      needs: W.needsAll,
      state: 'installed',
      version: m.agent_version,
    });
  return out;
}

/** The ones that block something: missing. */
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
          kind={c.state === 'installed' ? 'ok' : 'failed'}
          word={W.state[c.state]}
        />
      ),
      kind: 'fit',
      line: 1,
    },
    {
      id: 'version',
      header: W.colVersion,
      cell: (c) => c.version || (c.state === 'installed' ? W.versionNotReported : ''),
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
  ];
  return (
    <Pane
      title={W.title}
      count={list.length}
      actions={
        wanted.length > 0 && admin ? (
          <LinkButton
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
          <Button disabled reason={admin ? W.nothingMissing : why} reasonQuiet>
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
