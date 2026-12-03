import { describe, expect, it } from 'vitest';
import { rowsOf } from '../../components/PoolTree';
import { buildOrbit } from './orbitData';
import { fixtureData } from './overviewFixture';
import { poolTreeData } from './poolTreeData';

describe('poolTreeData', () => {
  const model = buildOrbit(fixtureData());
  const data = poolTreeData(model);
  it('puts repositories and waiting or running jobs on the work side, systems, machines and slots on the pool side', () => {
    const kinds = (side: 'work' | 'pool') =>
      new Set(data.nodes.filter((n) => n.side === side).map((n) => n.kind));
    expect([...kinds('work')].sort()).toEqual(['job', 'repository']);
    expect([...kinds('pool')].sort()).toEqual(['machine', 'slot', 'system']);
  });
  it('gives every node an existing parent and every link two existing nodes', () => {
    const ids = new Set(data.nodes.map((n) => n.id));
    for (const n of data.nodes) expect(n.parent === null || ids.has(n.parent)).toBe(true);
    for (const l of data.links) expect(ids.has(l.from) && ids.has(l.to)).toBe(true);
  });
  it('draws as many machine rows as the model has machines', () => {
    const rows = rowsOf(data.nodes, 'pool', {});
    expect(rows.filter((r) => r.node.kind === 'machine')).toHaveLength(
      model.machines.length,
    );
  });
});
