// LOOK389 (D696): the words of the Scanning step of Add a machine and of its setting (content.md, Add a machine scanning words).
import type { FoundJoin } from './scanApi';

export const SCAN_WORDS = {
  stepName: 'Scanning',
  guide: 'crsp looks for computers on your network that it can run on. Nothing is installed yet.',
  found: 'Machines found on your network',
  scanning: 'Scanning your network',
  progress: (done: number, total: number, found: number) =>
    `Scanning your network: ${done} of ${total} addresses, ${found === 1 ? '1 machine' : `${found} machines`} found`,
  finished: (total: number, found: number) =>
    `Scanned ${total} addresses, ${found === 1 ? '1 machine' : `${found} machines`} found.`,
  stoppedAt: 'The scan stopped when you went on.',
  rescan: 'Rescan',
  allowLine: 'crsp may scan your network for machines to add. It does not until you allow it.',
  allow: 'Allow scanning',
  allowBusy: 'Saving',
  openSetting: 'Open the setting',
  firewall:
    'Windows may block the scan. In Windows Security, allow crsp through the firewall and turn on network discovery, then press Rescan.',
  empty: 'No machine on your network can run crsp yet. Check that the machine is on and on this network, then press Rescan.',
  inPool: 'Already in the pool',
  manual: 'Not listed? Open a link on that computer',
  manualHelp: 'You name the machine and pick its system. Then you open a short link on it.',
  thisPc: 'This PC',
  thisPcHelp: 'The PC the controller runs on joins by itself.',
  lookFirst: 'Look at the address first, then pick the machine it finds.',
  pickFirst: 'Pick a machine from the list, or one of the other choices.',
  failed: 'Could not scan the network.',
  skipped: (n: number) =>
    n === 1
      ? '1 other device was skipped. It is a phone, printer, TV or the like, and crsp cannot run on it.'
      : `${n} other devices were skipped. They are phones, printers, TVs and the like, and crsp cannot run on them.`,
  join: (j: FoundJoin): string =>
    j === 'ssh'
      ? 'SSH is open'
      : j === 'windows-remote'
        ? 'Windows remote access is open (crsp does not use it)'
        : 'No remote sign-in: open a link on that computer',
  settingName: 'Scan the local network',
  settingWhy: 'Lets the controller look for computers on your network when you add a machine.',
  settingEffect: 'Add a machine lists the compatible machines it finds. Nothing is installed by a scan.',
  settingCheck: 'Scan the local network for machines to add',
  settingCheckHelp:
    'The controller sends a short question to each address on your network and lists the computers crsp can run on. Off until you allow it.',
  settingOn: 'On',
  settingOff: 'Off, not allowed yet',
  // LOOK390 (D701, D702, D703, D709)
  sourceController: 'Scanned by the controller',
  sourceMachine: (name: string, network: string) => `Scanned by ${name} on ${network}`,
  noSource: (network: string) =>
    `No pool machine is on ${network} yet, and the controller cannot see it. Type an address, or open a link on that computer.`,
  rangeFold: 'Scan another range',
  rangeLabel: 'Range to scan',
  rangeHelp: 'A private range such as 192.168.2.0/24. Private means 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16. At most 1,024 addresses.',
  rangeScan: 'Scan this range',
  rangeBusy: 'Scanning',
  rangeEmpty: 'Type a range first.',
  address: 'Type an address',
  addressHelp: 'One machine, by its address. crsp looks at that address only.',
  addressLabel: 'Address',
  addressLook: 'Look at this address',
  addressBusy: 'Looking',
  addressEmpty: 'Type an address first.',
  ignore: 'Ignore',
  ignoredLine: (n: number) => `${n} ignored`,
  ignoredCaption: 'Machines you ignored',
  undo: 'Undo',
  ignoredSetting: 'Ignored machines',
  ignoredNone: 'No machine is ignored. Add a machine lists every machine it finds.',
  ignoredHelp: 'Add a machine does not list these. Remove one to see it again.',
  remove: 'Remove',
} as const;
