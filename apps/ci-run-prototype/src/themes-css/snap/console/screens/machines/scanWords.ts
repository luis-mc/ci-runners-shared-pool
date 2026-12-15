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
  manual: 'Not listed? Add it by name, command or installer file',
  manualHelp: 'Pick the system and how it joins yourself.',
  thisPc: 'This PC',
  thisPcHelp: 'The PC the controller runs on joins by itself.',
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
        ? 'Windows remote access is open'
        : 'No remote access: install by command or installer',
  settingName: 'Scan the local network',
  settingWhy: 'Lets the controller look for computers on your network when you add a machine.',
  settingEffect: 'Add a machine lists the compatible machines it finds. Nothing is installed by a scan.',
  settingCheck: 'Scan the local network for machines to add',
  settingCheckHelp:
    'The controller sends a short question to each address on your network and lists the computers crsp can run on. Off until you allow it.',
  settingOn: 'On',
  settingOff: 'Off, not allowed yet',
} as const;
