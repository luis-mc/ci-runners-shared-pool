// Component 98, the model: rows and guides, the route, select, the fold.
import { describe, expect, it } from 'vitest';
import {
  foldMachines,
  foldNodes,
  rowsOf,
  routeOf,
  selectNode,
  worstOf,
  type FoldMachine,
  type PoolData,
  type PoolNode,
} from './model';

const n = (id: string, side: PoolNode['side'], parent: string | null): PoolNode => ({
  id,
  side,
  kind: 'x',
  label: id,
  tone: 'ok',
  parent,
});
const data: PoolData = {
  nodes: [
    n('repo', 'work', null),
    n('j1', 'work', 'repo'),
    n('j2', 'work', 'repo'),
    n('sys', 'pool', null),
    n('m1', 'pool', 'sys'),
    n('m2', 'pool', 'sys'),
  ],
  links: [
    { from: 'j1', to: 'm1' },
    { from: 'j2', to: 'm2' },
  ],
};

describe('rows', () => {
  it('draws guides and hides the children of a closed branch', () => {
    const rows = rowsOf(data.nodes, 'work');
    expect(rows.map((r) => r.guide)).toEqual(['', '├─ ', '└─ ']);
    expect(rows.map((r) => r.open)).toEqual([true, null, null]);
    expect(rowsOf(data.nodes, 'work', { repo: false }).map((r) => r.node.id)).toEqual([
      'repo',
    ]);
  });
  it('keeps the order the nodes came in', () => {
    expect(rowsOf(data.nodes, 'pool').map((r) => r.node.id)).toEqual(['sys', 'm1', 'm2']);
  });
});

describe('route', () => {
  it('lights the selected node, its links and their ancestors', () => {
    const r = routeOf(data, 'j1');
    expect([...r.nodes].sort()).toEqual(['j1', 'm1', 'repo', 'sys']);
    expect(r.links).toEqual([{ from: 'j1', to: 'm1' }]);
  });
  it('lights the links of everything under a selected branch', () => {
    expect(routeOf(data, 'repo').links).toHaveLength(2);
  });
  it('lights nothing with nothing selected', () => {
    expect(routeOf(data, null).nodes.size).toBe(0);
  });
});

describe('select(nodeId)', () => {
  it('opens the ancestors so the row shows', () => {
    const s = selectNode(data.nodes, { selected: null, open: { sys: false } }, 'm2');
    expect(s.selected).toBe('m2');
    expect(s.open['sys']).toBe(true);
  });
  it('ignores an unknown id and clears with null', () => {
    const start = { selected: 'j1', open: {} };
    expect(selectNode(data.nodes, start, 'nope')).toBe(start);
    expect(selectNode(data.nodes, start, null).selected).toBeNull();
  });
});

describe('fold', () => {
  const ms: FoldMachine[] = [
    {
      id: 'm1',
      worst: 'busy',
      jobs: 2,
      system: { id: 's1', name: 'Linux' },
      size: { id: 'l', name: 'Large', rank: 2 },
    },
    {
      id: 'm2',
      worst: 'offline',
      jobs: 0,
      system: { id: 's1', name: 'Linux' },
      size: { id: 's', name: 'Small', rank: 0 },
    },
    { id: 'm3', worst: 'online', jobs: 1, system: { id: 's2', name: 'Mac' } },
  ];
  it('groups by system with the worst state of each group', () => {
    const g = foldMachines(ms, 'system');
    expect(g.map((x) => [x.name, x.worst, x.jobs, x.offline])).toEqual([
      ['Linux', 'offline', 2, 1],
      ['Mac', 'online', 1, 0],
    ]);
  });
  it('orders sizes by rank and sends a machine without a key to none', () => {
    expect(foldMachines(ms, 'size').map((x) => x.id)).toEqual(['s', 'l', 'none']);
  });
  it('ranks the worst state', () => {
    expect(worstOf('busy', 'over')).toBe('over');
    expect(worstOf('offline', 'over')).toBe('offline');
  });
  it('moves the machines under closed group rows', () => {
    const f = foldNodes(
      data.nodes,
      foldMachines(
        [
          { id: 'm1', worst: 'busy', jobs: 1, system: { id: 'a', name: 'A' } },
          { id: 'm2', worst: 'online', jobs: 0, system: { id: 'a', name: 'A' } },
        ],
        'system',
      ),
      'system',
    );
    expect(f.closed).toEqual(['group:system:a']);
    expect(f.nodes.find((x) => x.id === 'm1')?.parent).toBe('group:system:a');
    const rows = rowsOf(f.nodes, 'pool', { 'group:system:a': false });
    expect(rows.map((r) => r.node.id)).toContain('group:system:a');
    expect(rows.map((r) => r.node.id)).not.toContain('m1');
  });
});
