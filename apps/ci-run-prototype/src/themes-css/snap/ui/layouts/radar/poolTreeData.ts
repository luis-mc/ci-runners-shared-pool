// The live pool as the shared PoolTree reads it (CRSP530): work on one side (repository, job), the pool that runs it on
// the other (system, machine, slot), a link from each running job to its slot. Pure; the words come from the page.
import type { PoolData, PoolNode, NodeTone } from '../../components/PoolTree';
import type { OrbitJob, OrbitMachine, OrbitModel, Tone } from './orbitData';

const TONE: Readonly<Record<Tone, NodeTone>> = {
  ok: 'ok',
  warn: 'warn',
  problem: 'problem',
  info: 'info',
  off: 'off',
  time: 'info',
};

const machineTone = (m: OrbitMachine): NodeTone =>
  m.state === 'offline'
    ? 'problem'
    : m.over || m.state === 'drained' || m.state === 'paused'
      ? 'warn'
      : m.state === 'busy'
        ? 'info'
        : 'ok';

export function poolTreeData(model: OrbitModel): PoolData {
  const nodes: PoolNode[] = [];
  const byJob = new Map<string, OrbitJob>(model.jobs.map((j) => [j.id, j]));
  for (const r of model.repos) {
    nodes.push({
      id: r.id,
      side: 'work',
      kind: 'repository',
      label: r.name,
      tone: 'ok',
      parent: null,
    });
  }
  for (const j of model.jobs) {
    if (j.step === 'finished') continue;
    nodes.push({
      id: j.id,
      side: 'work',
      kind: 'job',
      label: j.name,
      tone: TONE[j.tone],
      parent: j.repoId,
      ...(j.text ? { note: j.text } : {}),
    });
  }
  for (const s of model.systems) {
    nodes.push({
      id: s.id,
      side: 'pool',
      kind: 'system',
      label: s.name,
      tone: 'ok',
      parent: null,
    });
  }
  const links: { from: string; to: string }[] = [];
  for (const m of model.machines) {
    nodes.push({
      id: m.id,
      side: 'pool',
      kind: 'machine',
      label: m.name,
      tone: machineTone(m),
      parent: m.systemId,
    });
    for (const sl of m.slots) {
      nodes.push({
        id: sl.id,
        side: 'pool',
        kind: 'slot',
        label: `${m.name} · ${sl.n}`,
        tone: sl.job ? 'info' : 'off',
        parent: m.id,
      });
      if (sl.job && byJob.has(sl.job)) links.push({ from: sl.job, to: sl.id });
    }
  }
  return { nodes, links };
}
