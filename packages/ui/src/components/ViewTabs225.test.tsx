// LOOK225 (D372): a page's view switches are the shared inner tab row (`Tabs`) in the control row: two groups side by
// side, each its own tab list; the arrow keys move and choose inside one group only.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Tabs } from './Controls';
import { PageHeader } from './layout';
import { handleRowKey } from './RowKeys';

afterEach(cleanup);

function Top() {
  const [show, setShow] = useState('live');
  const [view, setView] = useState('list');
  return (
    <PageHeader
      title="Runs"
      controls={
        <>
          <Tabs
            label="Show"
            tabs={[
              { id: 'live', label: 'Live' },
              { id: 'history', label: 'History' },
            ]}
            current={show}
            onChange={setShow}
          />
          <Tabs
            label="View"
            tabs={[
              { id: 'list', label: 'List' },
              { id: 'timeline', label: 'Timeline' },
              { id: 'visual', label: 'Radar' },
            ]}
            current={view}
            onChange={setView}
          />
        </>
      }
      count="11 runs"
    />
  );
}

function press(key: string) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  Object.defineProperty(e, 'target', { value: document.activeElement });
  act(() => {
    handleRowKey(e);
  });
}

describe('Tabs as the view switches of a page top', () => {
  it('draws each switch as its own tab list in the control row, no joined buttons', () => {
    const { container } = render(<Top />);
    const row = container.querySelector('.ds-page-controls');
    const lists = row?.querySelectorAll(':scope > [role="tablist"].ds-tabs');
    expect(lists?.length).toBe(2);
    expect(row?.querySelector('.ds-segmented')).toBeNull();
    expect(row?.querySelector('[aria-pressed]')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Live' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('tab', { name: 'List' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    // One focus stop per group: the chosen tab.
    expect(screen.getByRole('tab', { name: 'History' }).tabIndex).toBe(-1);
    expect(row?.querySelector('.ds-page-controls__count')?.textContent).toBe('11 runs');
  });

  it('moves and chooses with the arrow keys inside one group only', () => {
    render(<Top />);
    const live = screen.getByRole('tab', { name: 'Live' });
    live.focus();
    press('ArrowRight');
    expect(document.activeElement?.textContent).toBe('History');
    expect(
      screen.getByRole('tab', { name: 'History' }).getAttribute('aria-selected'),
    ).toBe('true');
    // The end of the group wraps to its start, never into the next group.
    press('ArrowRight');
    expect(document.activeElement?.textContent).toBe('Live');
    expect(screen.getByRole('tab', { name: 'List' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
    expect(
      screen.getByRole('tab', { name: 'Timeline' }).getAttribute('aria-selected'),
    ).toBe('true');
  });
});
