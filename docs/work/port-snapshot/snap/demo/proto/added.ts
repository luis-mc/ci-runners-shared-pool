// LOOK391 (item 5): a machine that Add a machine has just added is its own machine in the demo fleet, with its own name,
// system, CPU and memory (from the scan), not an existing one. Its job systems follow what Get ready set up, and the
// answer to the container question of Review (D711).
import { MACHINES, type MachineDef } from '../../../fleet';
import type { OsName } from '../../snap/console/screens/machines/addApi';
import { setBackends } from './backends';

/** CPU, memory and system text of the demo machines the scan finds; any other name gets a plain default. */
const HARDWARE: Record<string, { cpu: string; cores: number; gb: number; label: string; shared?: string }> = {
  'old-laptop': { cpu: 'Intel Core i5-8250U', cores: 4, gb: 16, label: 'Ubuntu 22.04 LTS' },
  'OFFICE-PC': { cpu: 'Intel Core i7-12700', cores: 12, gb: 32, label: 'Windows 11 Pro' },
  // LOOK417 (F3): the controller's own PC, as the first-run persona has it (a Windows 11 mini-PC); and the guests and Macs the scan finds.
  'Mini-PC (this PC)': { cpu: 'Intel Core i7-12700T', cores: 12, gb: 32, label: 'Windows 11 Pro' },
  // LOOK423 (R3-7): the two guests run on one Proxmox host (pve, an N100 with 4 cores and 16 GB): memory is split 8 and 8, the 4 cores are shared, and the
  // facts say so, so neither guest reads as the whole host.
  'docker-lxc': { cpu: 'Intel N100', cores: 4, gb: 8, label: 'Ubuntu 24.04 LTS', shared: 'shared with win-vm on pve' },
  'win-vm': { cpu: 'Intel N100', cores: 4, gb: 8, label: 'Windows 11 Pro', shared: 'shared with docker-lxc on pve' },
  'Studio MacBook': { cpu: 'Apple M2 Pro', cores: 10, gb: 16, label: 'macOS 15' },
  'Mac mini (new)': { cpu: 'Apple M4', cores: 10, gb: 16, label: 'macOS 15' },
  'BUILD-NUC': { cpu: 'Intel Core i5-1240P', cores: 12, gb: 16, label: 'Windows 11 Pro' },
};
/** LOOK417 (F2, F3, D802): the controller's own PC. Add a machine joins it here, and the first run joins it by the same call. */
export const THIS_PC = { name: 'Mini-PC (this PC)', os: 'windows' as OsName, arch: 'amd64' as const };
export const addThisPcDemo = (): string => {
  const id = addMachineDemo(THIS_PC.name, THIS_PC.os, THIS_PC.arch);
  // The controller's PC runs Linux jobs in Docker in WSL 2, set up when it was installed.
  setupAdded(THIS_PC.name, THIS_PC.os, { containers: true, docker: true });
  return id;
};
/** The machines whose Docker answers: their Linux jobs run in fresh containers. */
export const addedDocker = new Set<string>();
/** Docker is installed on the machine (whatever the container answer was), and the machines that keep a Linux runner. */
export const addedInstalled = new Set<string>();
export const addedKept = new Set<string>();
const slug = (name: string): string => `added-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
export const addedIdOf = slug;

/** LOOK393: the cores and memory the demo gives a machine of this name (the scan's text), for the room estimate before it joins. */
export const hardwareOf = (name: string): { cores: number; gb: number } => {
  const hw = HARDWARE[name];
  return { cores: hw?.cores ?? 4, gb: hw?.gb ?? 8 };
};

/** Makes the machine (once per name) and returns its id. */
export function addMachineDemo(name: string, os: OsName, arch: 'amd64' | 'arm64' = 'amd64'): string {
  const id = slug(name);
  if (MACHINES.some((m) => m.id === id)) return id;
  const hw = HARDWARE[name] ?? { cpu: 'Unknown CPU', cores: 4, gb: 8, label: os === 'windows' ? 'Windows 11' : os === 'macos' ? 'macOS 15' : 'Ubuntu 24.04 LTS' };
  const def: MachineDef = {
    id,
    name,
    os,
    osLabel: hw.label,
    arch,
    host: `${hw.label}, ${arch === 'arm64' ? 'arm64' : 'x64'}`,
    hardware: `${hw.cpu}, ${hw.cores} cores${hw.shared ? `, ${hw.shared}` : ''}`,
    cores: hw.cores,
    memoryGb: hw.gb,
    // A Mac runs at most 2 Tart VMs at a time (LOOK423, R3-7); the other systems run one job per 2 cores.
    slots: os === 'macos' ? 2 : Math.max(1, Math.floor(hw.cores / 2)),
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: os === 'linux' ? 'Docker containers' : 'Persistent runners',
    labels: [os, arch === 'arm64' ? 'arm64' : 'x64'],
    runners: [],
    base: { memory: 8, cpu: 3 },
    perJob: { memory: 20, cpu: 20 },
    phase: 1.3,
    windows: [],
  };
  (MACHINES as MachineDef[]).push(def);
  setBackends(id, os, { docker: false });
  return id;
}

/** Get ready ran: Docker is there or not, and a Linux machine that answered No keeps one runner of its own. */
export function setupAdded(name: string, os: OsName, o: { containers: boolean; docker: boolean }): void {
  const id = slug(name);
  const def = MACHINES.find((m) => m.id === id);
  if (!def) return;
  setBackends(id, os, { docker: o.docker, kept: os === 'linux' && !o.containers });
  if (o.docker && o.containers) addedDocker.add(id);
  else addedDocker.delete(id);
  if (o.docker) addedInstalled.add(id);
  else addedInstalled.delete(id);
  if (os === 'linux' && !o.containers) addedKept.add(id);
  else addedKept.delete(id);
  if (os === 'linux' && !o.containers) {
    (def as { runners: MachineDef['runners'] }).runners = [
      { name: `${id}-host-1-r1298241001`, machineId: id, slot: 1, backend: 'host', labels: ['linux', 'x64'], note: 'systemd service; workspace wiped before each job' },
    ];
  }
}
