// LOOK389 (D696): the words of the Scanning step of Add a machine and of its setting (content.md, Add a machine scanning words).
import type { FoundJoin } from './scanApi';

export const SCAN_WORDS = {
  stepName: 'Find',
  guide:
    'Pick the machine to add. crsp looks for computers on your network that it can run on. Nothing is installed yet.',
  found: 'Machines you can add',
  scanning: 'Scanning your network',
  progress: (done: number, total: number, found: number) =>
    `Scanning your network: ${done} of ${total} addresses, ${found === 1 ? '1 machine' : `${found} machines`} found`,
  finished: (total: number, found: number) =>
    `Scanned ${total} addresses, ${found === 1 ? '1 machine' : `${found} machines`} found.`,
  stoppedAt: 'The scan stopped when you went on.',
  rescan: 'Rescan',
  allowLine:
    'crsp may scan your network for machines to add. It does not until you allow it.',
  allow: 'Allow scanning',
  allowBusy: 'Saving',
  openSetting: 'Open the setting',
  firewall:
    'Windows may block the scan. In Windows Security, allow crsp through the firewall and turn on network discovery, then press Rescan.',
  empty:
    'No machine on your network can run crsp yet. Check that the machine is on and on this network, then press Rescan.',
  inPool: 'Already in the pool',
  manual: 'Not listed? Open a link on that computer',
  manualHelp:
    'You name the machine and pick its system. Then you open a short link on it.',
  thisPc: 'This PC',
  thisPcHelp: 'The PC the controller runs on joins by itself.',
  // LOOK417 (F5): This PC and the AWS machine are rows of the list, not a second question.
  thisPcAddress: 'This computer',
  thisPcJoin: 'Joins by itself, no sign-in needed',
  addThisPc: 'Add this PC',
  cloudName: 'AWS machine',
  cloudAddress: 'Your AWS account',
  cloudJoin: 'crsp starts an EC2 instance for you',
  cloudSystem: 'Linux or Windows',
  // LOOK417 (D801, F7): what the scan says about a Proxmox host or guest, and a Mac with Remote Login off.
  proxmoxHost: 'Proxmox host: crsp runs in its containers or VMs, not on the host',
  proxmoxHostPick: 'Not on the host',
  proxmoxContainer: 'Proxmox container. SSH is open',
  proxmoxVm: 'Proxmox VM. No remote sign-in: open a link on that computer',
  // LOOK423 (R3-3): the one Proxmox setting each guest needs, named before Pick so it is set in one visit to Proxmox.
  proxmoxContainerSetting: 'In Proxmox: Options > Features, Nesting and keyctl.',
  proxmoxVmSetting: 'In Proxmox: Hardware > Processors, type host, then restart the VM.',
  proxmoxFirst:
    'Set these in Proxmox first, in one visit. Each guest below says its setting.',
  macRemoteLogin:
    'Turn on Remote Login in System Settings > General > Sharing. Then press Rescan, or open a link on it',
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
        : j === 'this-pc'
          ? 'Joins by itself, no sign-in needed'
          : j === 'cloud'
            ? 'crsp starts an EC2 instance for you'
            : 'No remote sign-in: open a link on that computer',
  /** The "How it can join" text of one found machine (Proxmox and a Mac with Remote Login off say more). */
  joinOf: (f: {
    join: FoundJoin;
    os: 'linux' | 'macos' | 'windows';
    proxmox?: 'host' | 'container' | 'vm';
  }): string =>
    f.proxmox === 'host'
      ? 'Proxmox host: crsp runs in its containers or VMs, not on the host'
      : f.proxmox === 'container'
        ? 'Proxmox container. SSH is open. In Proxmox: Options > Features, Nesting and keyctl.'
        : f.proxmox === 'vm'
          ? 'Proxmox VM. No remote sign-in: open a link on that computer. In Proxmox: Hardware > Processors, type host, then restart the VM.'
          : f.join === 'none' && f.os === 'macos'
            ? 'Turn on Remote Login in System Settings > General > Sharing. Then press Rescan, or open a link on it'
            : f.join === 'ssh'
              ? 'SSH is open'
              : f.join === 'windows-remote'
                ? 'Windows remote access is open (crsp does not use it)'
                : f.join === 'this-pc'
                  ? 'Joins by itself, no sign-in needed'
                  : f.join === 'cloud'
                    ? 'crsp starts an EC2 instance for you'
                    : 'No remote sign-in: open a link on that computer',
  settingName: 'Scan the local network',
  settingWhy:
    'Lets the controller look for computers on your network when you add a machine.',
  settingEffect:
    'Add a machine lists the compatible machines it finds. Nothing is installed by a scan.',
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
  rangeFieldName: 'Range to scan',
  otherWaysName: 'Other ways to add a machine',
  rangeHelp:
    'A private range such as 192.168.2.0/24. Private means 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16. At most 1,024 addresses.',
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
  // LOOK507 (owner 27 Dec): two tabs on Find. A reason is about how the machine is deployed, never about the service on it.
  tabsLabel: 'Machines found',
  tabJoin: 'Can join',
  tabInvalid: 'Found but not valid',
  joinHint:
    'Machines that crsp cannot use are on the Found but not valid tab, each with the reason.',
  joinEmpty: 'Nothing you can use yet. See Found but not valid.',
  notValidCaption: 'Machines found that crsp cannot use',
  notValidEmpty: 'Nothing was ruled out.',
  otherWay: 'Another way',
  whyProxmox: 'This is a Proxmox host. crsp runs in a VM on it, not on the host.',
  seenProxmox: 'web page on port 8006',
  whyContainer: 'This is a container, not a machine. crsp needs a full machine or VM.',
  seenContainer: 'machine type: lxc, read after you signed in',
  whyInPool: 'This machine is already in your pool.',
  seenInPool: 'same name and system as a machine in Machines',
  containerStopped: (address: string) =>
    `${address} is a container, not a machine. crsp needs a full machine or VM. Nothing was installed. Go back to Find: it is now on Found but not valid.`,
  /** The reason a found machine is not valid, with what crsp saw; none when it can join. A container is known only after sign-in. */
  ruling: (
    f: {
      machine_id?: string;
      proxmox?: 'host' | 'container' | 'vm';
      device?: 'router' | 'ap';
    },
    container: boolean,
  ): { why: string; seen: string } | undefined =>
    f.device
      ? {
          why: 'This is a router or access point. It is not a computer for CI jobs.',
          seen:
            f.device === 'router'
              ? 'answers as the network gateway; router web page on port 80'
              : 'answers as a Wi-Fi access point; vendor web page',
        }
      : f.proxmox === 'host'
        ? {
            why: 'This is a Proxmox host. crsp runs in a VM on it, not on the host.',
            seen: 'web page on port 8006',
          }
        : container
          ? {
              why: 'This is a container, not a machine. crsp needs a full machine or VM.',
              seen: 'machine type: lxc, read after you signed in',
            }
          : f.machine_id
            ? {
                why: 'This machine is already in your pool.',
                seen: 'same name and system as a machine in Machines',
              }
            : undefined,
} as const;
