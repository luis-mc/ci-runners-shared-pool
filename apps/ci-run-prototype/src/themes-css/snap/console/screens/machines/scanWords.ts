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
  manual: 'Not listed? Open a link on that computer',
  manualHelp:
    'You name the machine and pick its system. Then you open a short link on it.',
  thisPc: 'This PC',
  // LOOK417 (F5): This PC is a row of the list, not a second question.
  thisPcAddress: 'This computer',
  addThisPc: 'Add this PC',
  // LOOK-addmachine-order (compare 112): the AWS machine is a row of the list. This controller cannot start one yet: the row is
  // there, its button is off and says why.
  cloudName: 'AWS machine',
  cloudAddress: 'Your AWS account',
  cloudSystem: 'Linux',
  cloudJoin: 'crsp starts an EC2 instance for you',
  cloudUnavailable: 'This controller cannot start AWS machines.',
  cloudNotConnected: 'Connect AWS first, in Setup.',
  // LOOK417 (D801, F7): what the scan says about a Proxmox host or guest, and a Mac with Remote Login off.
  proxmoxContainer: 'Proxmox container. SSH is open',
  // LOOK423 (R3-3): the one Proxmox setting each guest needs, named before Pick so it is set in one visit to Proxmox.
  proxmoxFirst:
    'Set these in Proxmox first, in one visit. Each guest below says its setting.',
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
          : j === 'cloud_machine'
            ? 'crsp starts an EC2 instance for you'
            : 'No remote sign-in: open a link on that computer',
  /** The "How it can join" text of one found machine (Proxmox and a Mac with Remote Login off say more). */
  joinOf: (f: {
    join: FoundJoin;
    os: 'linux' | 'macos' | 'windows';
    proxmox?: 'host' | 'container' | 'vm';
  }): string =>
    f.proxmox === 'container'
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
                : f.join === 'cloud_machine'
                  ? 'crsp starts an EC2 instance for you'
                  : 'No remote sign-in: open a link on that computer',
  // LOOK390 (D701, D702, D703, D709)
  sourceController: 'Scanned by the controller',
  sourceMachine: (name: string, network: string) => `Scanned by ${name} on ${network}`,
  noSource: (network: string) =>
    `No pool machine is on ${network} yet, and the controller cannot see it. Type an address, or open a link on that computer.`,
  rangeFold: 'Scan another range',
  rangeLabel: 'Range to scan',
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
  // CRSP825 (LOOK507, owner 27 Dec): two tabs on Find. A reason is about how the machine is deployed, never about the service
  // on it: Plex, Home Assistant, DNS and media are never a reason.
  tabsLabel: 'Machines found',
  tabJoin: 'Can join',
  tabInvalid: 'Found but not valid',
  joinHint:
    'Machines that crsp cannot use are on the Found but not valid tab, each with the reason.',
  joinEmpty: 'Nothing you can use yet. See Found but not valid.',
  notValidCaption: 'Machines found that crsp cannot use',
  notValidEmpty: 'Nothing was ruled out.',
  whyHeader: 'Why not',
  otherWay: 'Another way',
  whyProxmox: 'This is a Proxmox host. crsp runs in a VM on it, not on the host.',
  whyRouter: 'This is a router or access point. It is not a computer for CI jobs.',
  whyContainer: 'This is a container, not a machine. crsp needs a full machine or VM.',
  whyInPool: 'This machine is already in your pool.',
  /** What crsp saw, by signal code (the contract's FoundRuling signals). */
  seen: (signal: string): string =>
    signal === 'port_8006'
      ? 'web page on port 8006'
      : signal === 'gateway'
        ? 'the address is the network gateway'
        : signal === 'upnp_router'
          ? 'it answers as an internet gateway device (UPnP)'
          : signal === 'upnp_ap'
            ? 'it answers as a Wi-Fi access point (UPnP)'
            : signal === 'router_page'
              ? 'a router web page'
              : signal === 'network_vendor'
                ? 'a network-equipment maker on its network card'
                : signal === 'same_machine'
                  ? 'same name and system as a machine in Machines'
                  : signal,
  /** What crsp saw of a container: its machine type, read after sign-in. */
  seenContainer: 'machine type: lxc, read after you signed in',
  containerStopped: (address: string) =>
    `${address} is a container, not a machine. crsp needs a full machine or VM. Nothing was installed. Go back to Find: it is now on Found but not valid.`,
  /**
   * The reason a found machine is not valid, with what crsp saw; none when it can join. The scan says it (`ruled_out`); a
   * container is known only after sign-in (`container`). An older controller sends no `ruled_out`, so a Proxmox host and a
   * machine of the pool are read from their other fields.
   */
  ruling: (
    f: {
      machine_id?: string | undefined;
      proxmox?: 'host' | 'container' | 'vm' | undefined;
      ruled_out?: { class: string; signals: readonly string[] } | undefined;
    },
    container: boolean,
  ): { why: string; seen: string } | undefined => {
    const r = f.ruled_out;
    if (r?.class === 'router_or_ap')
      return {
        why: SCAN_WORDS.whyRouter,
        seen: r.signals.map((s) => SCAN_WORDS.seen(s)).join('; '),
      };
    if (r?.class === 'proxmox_host' || (!r && f.proxmox === 'host'))
      return { why: SCAN_WORDS.whyProxmox, seen: SCAN_WORDS.seen('port_8006') };
    if (container || r?.class === 'container')
      return { why: SCAN_WORDS.whyContainer, seen: SCAN_WORDS.seenContainer };
    if (r?.class === 'in_pool' || (!r && f.machine_id))
      return { why: SCAN_WORDS.whyInPool, seen: SCAN_WORDS.seen('same_machine') };
    return undefined;
  },
  remove: 'Remove',
} as const;
