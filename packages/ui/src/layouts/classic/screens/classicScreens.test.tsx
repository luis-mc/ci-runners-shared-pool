// LOOK91: Classic arranges the Machines body its own way; every other layout keeps its own.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../../registry';
import { classicScreens } from '../index';
import { ClassicMachines } from './ClassicMachines';

const slots = {
  list: <p>plain</p>,
  listWithActions: <p>actions</p>,
  sizes: <p>sizes</p>,
  actions: <p>add</p>,
};
const props = { title: 'Machines', lead: '', data: { pool: undefined }, children: null };

describe('Classic screens (LOOK91)', () => {
  it('names machines, machine and runner and nothing else yet', () => {
    expect(Object.keys(classicScreens)).toEqual(['machines', 'machine', 'runner']);
  });
  it('puts the tools above the box when the page gives them, else the list with actions', () => {
    const { rerender } = render(
      <ClassicMachines
        {...props}
        slots={{ ...slots, listToolbarOutside: <p>outside</p> }}
      />,
    );
    expect(screen.getByText('outside')).toBeTruthy();
    expect(screen.queryByText('sizes')).toBeNull();
    rerender(<ClassicMachines {...props} slots={slots} />);
    expect(screen.getByText('actions')).toBeTruthy();
  });
  it('leaves the other layouts without a machines template of Classic', () => {
    for (const l of LAYOUTS.filter(
      (x) =>
        x.slug !== 'classic' &&
        x.slug !== 'bulletin' &&
        x.slug !== 'radar' &&
        x.slug !== 'mission' &&
        !['current', 'gates', 'pixel', 'prompt', 'sheet'].includes(x.slug),
    ))
      expect(l.screens?.machines).toBeUndefined();
  });
});
