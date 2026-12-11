// CRSP511: what a frame adds to the shared parts (`FrameExtras`). Off by default, so every frame that does not opt in
// (Terminal and the others) gets the parts exactly as before; Bulletin turns each one on.
import { cleanup, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Segmented, Tabs } from './Controls';
import { CommandLine, FrameExtrasContext, type FrameExtras } from './FrameExtras';
import { KeyHints, KeyHintsProvider, useKeyHints } from './KeyHints';
import { PageHeader } from './layout';
import { SearchTable } from './SearchTable';
import { Header } from './Shell';

afterEach(cleanup);

const ALL: FrameExtras = { commandLines: true, listBoard: true };

function With({ extras, children }: { extras?: FrameExtras; children: ReactNode }) {
  return extras ? (
    <FrameExtrasContext.Provider value={extras}>{children}</FrameExtrasContext.Provider>
  ) : (
    <>{children}</>
  );
}

const STATES = [
  {
    value: 'queued' as const,
    label: 'Queue',
    count: 11,
    cli: 'crsp job list --state queued',
  },
  { value: 'done' as const, label: 'Done', count: 28, cli: 'crsp history' },
];

describe('FrameExtras: off by default', () => {
  it('a section row stays in the page without a slot', () => {
    const { container } = render(
      <Tabs
        label="Pool sections"
        section
        tabs={[{ id: 'a', label: 'A' }]}
        current="a"
        onChange={() => {}}
      />,
    );
    expect(container.querySelector('[role="tablist"]')).not.toBeNull();
  });
  it('choices show no count and no command; a title, no command line', () => {
    const { container } = render(
      <>
        <Segmented
          label="State"
          options={STATES}
          value=""
          onChange={() => {}}
          allCount={39}
          allCli="crsp job list"
        />
        <PageHeader title="Pool" cli="crsp job list" />
        <CommandLine cli="crsp job list" />
      </>,
    );
    expect(container.textContent).not.toContain('crsp');
    expect(container.textContent).not.toContain('11');
    expect(container.querySelector('[data-board]')).toBeNull();
  });
});

// LOOK261 (D442, LOOK258): the header is the same in every frame: it shows the data time and never a role.
describe('the header facts', () => {
  it('shows the data time and no role text, with or without extras', () => {
    for (const extras of [undefined, ALL]) {
      const { container, unmount } = render(
        <With {...(extras ? { extras } : {})}>
          <Header
            product="P"
            paletteHint="Ctrl+K"
            onPalette={() => {}}
            asOf="Data as of now"
          />
        </With>,
      );
      expect(container.querySelector('.ds-header__asof')?.textContent).toBe(
        'Data as of now',
      );
      expect(container.querySelector('.ds-header__role')).toBeNull();
      unmount();
    }
  });
});

describe('FrameExtras: turned on (Bulletin)', () => {
  it('draws a section row in the frame slot', () => {
    function Frame() {
      const [slot, setSlot] = useState<HTMLElement | null>(null);
      return (
        <FrameExtrasContext.Provider value={{ sectionSlot: slot }}>
          <div data-testid="slot" ref={setSlot} />
          <main data-testid="page">
            <Tabs
              label="Pool sections"
              section
              tabs={[{ id: 'a', label: 'A' }]}
              current="a"
              onChange={() => {}}
            />
            <Tabs
              label="Inner"
              tabs={[{ id: 'b', label: 'B' }]}
              current="b"
              onChange={() => {}}
            />
          </main>
        </FrameExtrasContext.Provider>
      );
    }
    const { getByTestId } = render(<Frame />);
    expect(
      getByTestId('slot').querySelector('[aria-label="Pool sections"]'),
    ).not.toBeNull();
    expect(getByTestId('page').querySelector('[aria-label="Pool sections"]')).toBeNull();
    // A row that is not the area's sections stays where it is.
    expect(getByTestId('page').querySelector('[aria-label="Inner"]')).not.toBeNull();
  });
  it('choices show their counts and commands; a command line shows the command, a title does not', () => {
    const { container, getByRole } = render(
      <With extras={ALL}>
        <Segmented
          label="State"
          options={STATES}
          value=""
          onChange={() => {}}
          allCount={39}
          allCli="crsp job list"
        />
        <PageHeader title="Pool" cli="crsp job list" />
        <CommandLine cli="crsp job list" />
      </With>,
    );
    expect(getByRole('button', { name: 'All 39' })).not.toBeNull();
    expect(getByRole('button', { name: 'Queue 11' })).not.toBeNull();
    expect(container.querySelectorAll('.ds-segmented__cli')).toHaveLength(3);
    // D468 (LOOK258; replaces "a title shows its command line"): a title shows no command line, even where the frame
    // shows them; the pane and choice commands stay, and a Help article keeps its line.
    expect(container.querySelector('.ds-page-header .ds-cmdline')).toBeNull();
    expect(container.querySelector('.ds-cmdline')?.textContent).toContain(
      'crsp job list',
    );
  });
  it('a list with a filter pane is one board: hint, command, choices, search, filter summary, table', () => {
    const { container } = render(
      <MemoryRouter>
        <With extras={ALL}>
          <SearchTable<{ id: string }>
            label="All"
            title="Jobs"
            hint="Waiting jobs first."
            cli="crsp job list"
            count="One row per job"
            caption="All jobs"
            rows={[{ id: 'a' }, { id: 'b' }]}
            rowKey={(r) => r.id}
            text={(r) => r.id}
            fields={{}}
            columns={[{ id: 'id', header: 'Id', cell: (r) => r.id }]}
            query=""
            onQuery={() => {}}
            filterPane={{
              summary: ['State: All', 'Last 90 days'],
              children: <span>fields</span>,
            }}
          />
        </With>
      </MemoryRouter>,
    );
    const board = container.querySelector('.ds-search-table[data-board] .ds-pane');
    expect(board).not.toBeNull();
    expect(board?.querySelector('.ds-pane__count')?.textContent).toBe('2');
    const text = board?.textContent ?? '';
    const order = [
      'Waiting jobs first.',
      'crsp job list',
      'Filters: State: All · Last 90 days',
      'fields',
      'One row per job',
    ];
    const at = order.map((w) => text.indexOf(w));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(board?.querySelector('table')).not.toBeNull();
    expect(container.querySelector('.ds-filter-pane')).toBeNull();
  });
});

describe('KeyHints: a key kept last', () => {
  it('stays after the keys a page registers later', () => {
    function Frame() {
      useKeyHints([{ keys: 'Ctrl+K', does: 'Commands', last: true }]);
      return null;
    }
    function Page() {
      useKeyHints([{ keys: 'j / k', does: 'Move' }]);
      return null;
    }
    const { container } = render(
      <KeyHintsProvider>
        <Frame />
        <Page />
        <KeyHints items={[{ keys: '/', does: 'search' }]} />
      </KeyHintsProvider>,
    );
    expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual([
      '/',
      'j / k',
      'Ctrl+K',
    ]);
  });
});
