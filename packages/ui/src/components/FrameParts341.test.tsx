// @vitest-environment jsdom
// LOOK341 (Release A, port of the layout and frame parts): behaviour of ViewFrame, SideFrame, InfoPanel, ActionSlot,
// Cluster `fixed`, the filter `toggle`, Pane `plain`, ActionBar idle status and SettingRow; and a gallery check that every
// `ds-` class these parts write is defined in components.css.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionBar } from './ActionBar';
import { FilterBar, visibleCount, type FilterDef } from './FilterBar';
import { InfoPanel } from './InfoPanel';
import { ActionSlot, Cluster, TopLiveMark } from './layout';
import { Pane } from './Pane';
import { SettingRow } from './SettingRow';
import { SideFrame } from './SideFrame';
import { filterLine, ViewFrame } from './ViewFrame';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const words = { enter: 'Full screen', exit: 'Exit full screen', filters: 'Filters on' };

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function frame(fullScreen?: boolean) {
  return render(
    <MemoryRouter>
      <ViewFrame
        title="Timeline"
        count={5}
        words={words}
        switcher={<span>switch</span>}
        {...(fullScreen === undefined ? {} : { fullScreen })}
      >
        <p>the view</p>
      </ViewFrame>
    </MemoryRouter>,
  );
}

describe('ViewFrame', () => {
  it('draws a Full screen button with the key f and the view in a titled pane', () => {
    frame();
    expect(screen.getByRole('button', { name: /Full screen/ })).toBeTruthy();
    expect(screen.getByText('the view')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Timeline' })).toBeTruthy();
  });

  it('the key f enters the layer, the same key and Esc leave it', () => {
    const { container } = frame();
    const root = container.querySelector('.ds-view-frame');
    expect(root?.getAttribute('data-full')).toBeNull();
    fireEvent.keyDown(window, { key: 'f' });
    expect(root?.getAttribute('data-full')).toBe('layer');
    expect(screen.getByRole('button', { name: /Exit full screen/ })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(root?.getAttribute('data-full')).toBeNull();
    fireEvent.keyDown(window, { key: 'f' });
    fireEvent.keyDown(window, { key: 'f' });
    expect(root?.getAttribute('data-full')).toBeNull();
  });

  it('the button toggles full screen and the switcher is hidden while it is on', () => {
    frame();
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(screen.queryByText('switch')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(screen.getByText('switch')).toBeTruthy();
  });

  it('f typed in a text box does nothing', () => {
    const { container } = frame();
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'f' });
    expect(
      container.querySelector('.ds-view-frame')?.getAttribute('data-full'),
    ).toBeNull();
    input.remove();
  });

  it('fullScreen=false: no button, the key f does nothing, the switcher stays', () => {
    const { container } = frame(false);
    expect(screen.queryByRole('button', { name: /Full screen/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'f' });
    expect(
      container.querySelector('.ds-view-frame')?.getAttribute('data-full'),
    ).toBeNull();
    expect(screen.getByText('switch')).toBeTruthy();
  });

  it('filterLine says what each filter is set to', () => {
    const f: FilterDef[] = [
      { id: 'a', label: 'A', value: 'x', options: [{ value: 'x', label: 'moobable' }] },
      { id: 'b', label: 'B', value: '', allLabel: 'Every machine', options: [] },
      { id: 'c', label: 'C', value: '', kind: 'chips', allLabel: 'All', options: [] },
    ];
    expect(filterLine(f)).toBe('moobable · every machine');
  });
});

describe('ActionSlot and Cluster fixed', () => {
  it('keeps its size when empty: a hidden ghost with the reserved label, not read aloud', () => {
    const { container } = render(<ActionSlot reserve="Debug shell" />);
    const slot = container.querySelector('.ds-action-slot');
    expect(slot?.getAttribute('data-empty')).toBe('');
    expect(slot?.getAttribute('aria-hidden')).toBe('true');
    expect(slot?.querySelector('.ds-action-slot__ghost')?.textContent).toBe(
      'Debug shell',
    );
  });

  it('shows the action when there is one, with no ghost', () => {
    const { container } = render(
      <ActionSlot reserve="Debug shell">
        <button type="button">Debug shell</button>
      </ActionSlot>,
    );
    expect(container.querySelector('.ds-action-slot__ghost')).toBeNull();
    expect(
      container.querySelector('.ds-action-slot')?.getAttribute('data-empty'),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Debug shell' })).toBeTruthy();
  });

  it('Cluster fixed sets data-fixed; by default it does not', () => {
    const { container } = render(
      <>
        <Cluster fixed>a</Cluster>
        <Cluster>b</Cluster>
      </>,
    );
    const rows = container.querySelectorAll('.ds-cluster');
    expect(rows[0]?.hasAttribute('data-fixed')).toBe(true);
    expect(rows[1]?.hasAttribute('data-fixed')).toBe(false);
  });

  it('TopLiveMark draws the live mark as a chip', () => {
    render(<TopLiveMark live={{ at: '08:02', text: 'Live. Last change 08:02.' }} />);
    const b = screen.getByRole('button', { name: /08:02/ });
    expect(b.className).toContain('ds-header__live-chip');
  });
});

function Toggles({ start = '', count = '3 jobs' }) {
  const [v, setV] = useState(start);
  const filters: FilterDef[] = [
    {
      id: 'failed',
      label: 'Failed',
      kind: 'toggle',
      value: v,
      options: [{ value: 'failed', label: 'Failed', count: 3 }],
    },
  ];
  return (
    <FilterBar
      label="Jobs"
      filters={filters}
      onChange={(_, value) => setV(value)}
      count={count}
    />
  );
}

describe('FilterBar toggle', () => {
  it('sets the filter when pressed and clears it when pressed again', () => {
    render(<Toggles />);
    const b = screen.getByRole('button', { name: /Failed/ });
    expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(b.getAttribute('data-toggle')).toBe('true');
    fireEvent.click(b);
    expect(
      screen.getByRole('button', { name: /Failed/ }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Failed/ }));
    expect(
      screen.getByRole('button', { name: /Failed/ }).getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('toggles with one group name stand under one name', () => {
    const filters: FilterDef[] = ['a', 'b'].map((id) => ({
      id,
      label: id,
      kind: 'toggle' as const,
      group: 'Motion',
      value: '',
      options: [{ value: id, label: id.toUpperCase() }],
    }));
    render(<FilterBar label="Jobs" filters={filters} onChange={() => undefined} />);
    expect(screen.getAllByText('Motion')).toHaveLength(1);
    expect(
      screen.getByRole('group', { name: 'Motion' }).querySelectorAll('.ds-chip'),
    ).toHaveLength(2);
  });

  it('the count stays by default and leaves out a repeat only with dedupeCount', () => {
    const filters: FilterDef[] = [
      {
        id: 'f',
        label: 'F',
        kind: 'toggle',
        value: 'x',
        options: [{ value: 'x', label: 'Failed', count: 3 }],
      },
    ];
    const { rerender } = render(
      <FilterBar
        label="Jobs"
        filters={filters}
        onChange={() => undefined}
        count="3 jobs"
      />,
    );
    expect(screen.getByText('3 jobs')).toBeTruthy();
    rerender(
      <FilterBar
        label="Jobs"
        filters={filters}
        onChange={() => undefined}
        count="3 jobs"
        dedupeCount
      />,
    );
    expect(screen.queryByText('3 jobs')).toBeNull();
  });

  it('visibleCount leaves out a count that repeats the number on the lit chip', () => {
    const lit: FilterDef[] = [
      {
        id: 'f',
        label: 'F',
        kind: 'toggle',
        value: 'x',
        options: [{ value: 'x', label: 'Failed', count: 3 }],
      },
    ];
    expect(visibleCount('3 jobs', lit)).toBeUndefined();
    expect(visibleCount('4 jobs', lit)).toBe('4 jobs');
    expect(visibleCount('no number', lit)).toBe('no number');
    expect(visibleCount(undefined, lit)).toBeUndefined();
    const all: FilterDef[] = [
      { id: 's', label: 'S', kind: 'chips', value: '', allLabel: 'All 22', options: [] },
    ];
    expect(visibleCount('22 jobs', all)).toBeUndefined();
  });
});

describe('Pane plain', () => {
  it('draws no title and no frame data, only the body; the title still names the region', () => {
    const { container } = render(
      <MemoryRouter>
        <Pane title="Info" plain>
          <p>tab content</p>
        </Pane>
      </MemoryRouter>,
    );
    expect(container.querySelector('.ds-pane__title')).toBeNull();
    expect(container.querySelector('.ds-pane')?.getAttribute('data-plain')).toBe('true');
    expect(screen.getByRole('region', { name: 'Info' })).toBeTruthy();
  });
});

describe('ActionBar idle', () => {
  it('shows no status text when idle, and keeps the status line', () => {
    const { container } = render(
      <ActionBar primary={<button type="button">Save</button>} />,
    );
    const status = container.querySelector('.ds-action-bar__status');
    expect(status).not.toBeNull();
    expect(status?.textContent).toBe('');
  });
});

describe('SettingRow', () => {
  const row = (same: boolean) =>
    render(
      <SettingRow
        control={<span>field</span>}
        name="Disk limit"
        defaultText="85%"
        same={same}
        onUseDefault={() => undefined}
      />,
    );
  it('has no "Same as default" when the value is the default', () => {
    row(true);
    expect(screen.queryByText(/Same as default/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Pool default: 85%')).toBeTruthy();
  });
  it('offers "Use the default" when it differs', () => {
    row(false);
    expect(screen.getByRole('button', { name: /Use the default/ })).toBeTruthy();
  });
});

describe('SideFrame', () => {
  it('draws the list and the content; on a phone the list folds behind a button', () => {
    const mm = (narrow: boolean) =>
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: narrow,
        media: q,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
    mm(false);
    const wide = render(
      <SideFrame side={<span>the list</span>} label="Jobs" toggle="Jobs list">
        <p>content</p>
      </SideFrame>,
    );
    expect(screen.getByRole('navigation', { name: 'Jobs' })).toBeTruthy();
    expect(screen.getByText('the list')).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
    wide.unmount();
    mm(true);
    render(
      <SideFrame side={<span>the list</span>} label="Jobs" toggle="Jobs list">
        <p>content</p>
      </SideFrame>,
    );
    expect(screen.queryByText('the list')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Jobs list' }));
    expect(screen.getByText('the list')).toBeTruthy();
  });
});

describe('InfoPanel', () => {
  it('draws one titled pane per group with items, skips an empty group, and gives a part its own place', () => {
    render(
      <MemoryRouter>
        <InfoPanel
          groups={[
            { title: 'Outcome', items: [{ name: 'State', value: 'Passed' }] },
            { title: 'Empty', items: [] },
            { title: 'Dependencies', part: <table aria-label="deps" /> },
            { title: 'Timing', items: [{ name: 'Started', value: '08:00' }] },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('region', { name: 'Outcome' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Timing' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Empty' })).toBeNull();
    expect(screen.getByRole('table', { name: 'deps' })).toBeTruthy();
    expect(screen.getByText('Passed')).toBeTruthy();
  });
});

describe('gallery: every class the new parts write is styled', () => {
  it('defines each ds- class in components.css', () => {
    const { container } = render(
      <MemoryRouter>
        <Cluster fixed>
          <ActionSlot reserve="Debug shell" />
        </Cluster>
        <ViewFrame title="Timeline" words={words} switcher={<span>s</span>}>
          <p>v</p>
        </ViewFrame>
        <SideFrame side={<span>l</span>} label="List" toggle="List">
          <InfoPanel
            groups={[{ title: 'Outcome', items: [{ name: 'State', value: 'Passed' }] }]}
          />
        </SideFrame>
      </MemoryRouter>,
    );
    const used = new Set<string>();
    container.querySelectorAll('[class]').forEach((el) =>
      el.classList.forEach((c) => {
        if (/^ds-(view-frame|sideframe|info-panel|action-slot)/.test(c)) used.add(c);
      }),
    );
    expect(used.size).toBeGreaterThan(5);
    for (const c of used) expect(css, c).toContain(`.${c}`);
  });
});
