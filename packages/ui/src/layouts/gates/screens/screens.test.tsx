// LOOK97: the Gate Board Machines body, and that no other layout gets it.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LAYOUTS } from '../../registry';
import { GATES_LAYOUT } from '../index';
import { GatesMachines } from './GatesMachines';

afterEach(cleanup);

describe('GatesMachines', () => {
  it('is the machines screen of the Gate Board entry only', () => {
    expect(GATES_LAYOUT.screens?.machines).toBe(GatesMachines);
    for (const l of LAYOUTS.filter(
      (x) =>
        ![
          'gates',
          'bulletin',
          'radar',
          'classic',
          'current',
          'prompt',
          'sheet',
          'pixel',
        ].includes(x.slug),
    ))
      expect(l.screens?.machines).toBeUndefined();
  });
  it('draws the list with the Action column, then the action, and leaves the pool size cards out', () => {
    const { container } = render(
      <GatesMachines
        title="Machines"
        lead=""
        data={{ pool: undefined }}
        slots={{
          list: <p>plain list</p>,
          listWithActions: <p>list with actions</p>,
          sizes: <p>cards</p>,
          actions: <button type="button">Add a machine</button>,
        }}
      >
        <p>console page</p>
      </GatesMachines>,
    );
    expect(screen.getByText('list with actions')).toBeTruthy();
    expect(screen.queryByText('plain list')).toBeNull();
    expect(screen.queryByText('cards')).toBeNull();
    expect(container.querySelector('.gates-page--machines')?.textContent).toMatch(
      /list with actions.*Add a machine/,
    );
  });
});
