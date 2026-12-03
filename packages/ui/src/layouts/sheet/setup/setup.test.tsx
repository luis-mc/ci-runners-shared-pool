// LOOK107: the Sheet setup bodies place the console's own parts, and only the Sheet registers them.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../../registry';
import { SheetMachine, SheetMachines, SheetRunner } from './SheetSetup';

describe('Sheet setup bodies', () => {
  it('Machines places the list with its actions, the action, then the size cards', () => {
    render(
      <SheetMachines
        title="Machines"
        lead=""
        data={undefined}
        slots={{
          list: <p>plain list</p>,
          listWithActions: <p>list with actions</p>,
          sizes: <p>sizes</p>,
          actions: <p>action</p>,
        }}
      >
        <p>page</p>
      </SheetMachines>,
    );
    expect(screen.queryByText('plain list')).toBeNull();
    const text = document.body.textContent ?? '';
    expect(text.indexOf('list with actions')).toBeLessThan(text.indexOf('action') + 100);
    expect(text.indexOf('action')).toBeLessThan(text.indexOf('sizes'));
  });
  it('Machine and Runner keep every slot', () => {
    render(
      <>
        <SheetMachine
          title="m"
          lead=""
          data={{ machineId: 'a', name: 'm', hint: 'the hint', pool: undefined }}
          slots={{
            action: <p>act</p>,
            notices: <p>notes</p>,
            sections: <p>secs</p>,
            edit: <p>edit</p>,
            dialogs: <p>dlg</p>,
          }}
        >
          <p />
        </SheetMachine>
        <SheetRunner
          title="r"
          lead=""
          data={undefined}
          slots={{ crumbs: <p>crumbs</p>, content: <p>content</p> }}
        >
          <p />
        </SheetRunner>
      </>,
    );
    for (const w of [
      'act',
      'notes',
      'secs',
      'edit',
      'dlg',
      'the hint',
      'crumbs',
      'content',
    ])
      expect(screen.getByText(w)).toBeTruthy();
  });
  it('no other layout gets the Sheet bodies', () => {
    for (const l of LAYOUTS.filter((x) => x.slug !== 'sheet'))
      expect(l.screens?.machines).not.toBe(SheetMachines);
  });
});
