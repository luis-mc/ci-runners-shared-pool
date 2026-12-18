// CRSP473: the props that extend Pane, Stat tile, the meters, Spark and the action bar (components 8, 58, 79, 80, 85,
// 48). A part without the new props draws as it did; each new prop has its own case.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ActionBar } from './ActionBar';
import { Button } from './Button';
import { Meter } from './Meter';
import { Pane } from './Pane';
import { OVER_BUDGET_WORD, SegMeter, budgetCell } from './SegMeter';
import { Spark } from './Spark';
import { StatTile } from './StatTile';

afterEach(cleanup);

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const block = (selector: string): string => {
  const at = css.lastIndexOf(`\n${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};

describe('Pane (component 8)', () => {
  it('without the new props has none of their marks', () => {
    render(<Pane title="Plain">x</Pane>);
    const pane = screen.getByRole('region', { name: 'Plain' });
    for (const a of ['data-tone', 'data-pane', 'data-fold'])
      expect(pane.hasAttribute(a)).toBe(false);
    expect(document.querySelector('.ds-pane__cli, .ds-pane__number, details')).toBeNull();
  });

  it('cli: the command is text in the head, the prompt glyph is hidden from a screen reader', () => {
    render(
      <Pane title="Jobs" cli="crsp job list">
        x
      </Pane>,
    );
    const cli = document.querySelector('.ds-pane__cli');
    expect(cli?.textContent).toBe('❯ crsp job list');
    expect(cli?.querySelector('[aria-hidden="true"]')?.textContent).toBe('❯');
  });

  it('number: a raised digit before the title, hidden from a screen reader, and the key on the pane', () => {
    render(
      <Pane title="Jobs" number={3}>
        x
      </Pane>,
    );
    const pane = screen.getByRole('region', { name: 'Jobs' });
    expect(pane.getAttribute('data-pane')).toBe('3');
    const n = document.querySelector('.ds-pane__number');
    expect(n?.textContent).toBe('³');
    expect(n?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Jobs');
  });

  it('fold: shows one summary line, opens on the person’s choice and keeps it', () => {
    render(
      <Pane title="Old jobs" fold={{ summary: '12 finished jobs' }}>
        <p>the list</p>
      </Pane>,
    );
    const details = document.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toBe('12 finished jobs');
    expect(
      screen.getByRole('region', { name: 'Old jobs' }).getAttribute('data-fold'),
    ).toBe('closed');
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(
      screen.getByRole('region', { name: 'Old jobs' }).getAttribute('data-fold'),
    ).toBe('open');
  });

  it('fold: the summary keeps its disclosure marker (flex or grid would drop it; CRSP704)', () => {
    const rule = block('.ds-pane__fold > summary');
    expect(rule).toMatch(/display:\s*list-item/);
    expect(rule).not.toMatch(/display:\s*(flex|grid|block|inline)/);
    expect(css).not.toMatch(/\.ds-pane__fold[^{]*summary[^{]*\{[^}]*list-style:\s*none/);
  });

  it('fold: open on first draw when asked', () => {
    render(
      <Pane title="Old jobs" fold={{ summary: 'x', open: true }}>
        body
      </Pane>,
    );
    expect((document.querySelector('details') as HTMLDetailsElement).open).toBe(true);
  });

  it('tone: sets the mark, and the stylesheet colours border and title in every theme (not only Terminal)', () => {
    render(
      <Pane title="Stuck" tone="problem">
        x
      </Pane>,
    );
    expect(screen.getByRole('region', { name: 'Stuck' }).getAttribute('data-tone')).toBe(
      'problem',
    );
    for (const [tone, token] of [
      ['ok', 'done'],
      ['note', 'note'],
      ['needs', 'needs-you'],
      ['problem', 'problem'],
    ] as const) {
      expect(block(`.ds-pane[data-tone='${tone}']:not(:focus-within)`)).toContain(
        `var(--ds-color-${token})`,
      );
      expect(block(`.ds-pane[data-tone='${tone}'] > .ds-pane__title`)).toContain(
        `var(--ds-color-${token})`,
      );
    }
    expect(css).not.toMatch(/\[data-theme-name='terminal'\] \.ds-pane\[data-tone/);
  });

  it('tone: the focus ring still wins on the border', () => {
    expect(block(`.ds-pane[data-tone='problem']:not(:focus-within)`)).toContain(
      'border-color',
    );
  });
});

describe('StatTile (component 58)', () => {
  it('without the new props draws no note, glyph or size', () => {
    render(<StatTile label="Jobs" value="4" tone="ok" />);
    expect(document.querySelector('.ds-stat__note, .ds-stat__glyph')).toBeNull();
    expect(document.querySelector('.ds-stat')?.hasAttribute('data-size')).toBe(false);
  });

  it('note: one line under the value', () => {
    render(<StatTile label="Waiting" value="3" note="for a free slot" />);
    expect(document.querySelector('.ds-stat__note')?.textContent).toBe('for a free slot');
  });

  it('glyph: the shape of the tone before the label, hidden from a screen reader; none without a tone', () => {
    render(<StatTile label="Failed" value="2" tone="problem" glyph />);
    const g = document.querySelector('.ds-stat__glyph');
    expect(g?.textContent).toBe('✕');
    expect(g?.getAttribute('aria-hidden')).toBe('true');
    cleanup();
    render(<StatTile label="Failed" value="2" glyph />);
    expect(document.querySelector('.ds-stat__glyph')).toBeNull();
  });

  it('big: marks the tile and enlarges the number', () => {
    render(<StatTile label="Jobs" value="4" big />);
    expect(document.querySelector('.ds-stat')?.getAttribute('data-size')).toBe('big');
    expect(block(".ds-stat[data-size='big'] .ds-stat__value")).toContain('font-size');
  });
});

describe('Meter and SegMeter (components 79, 85): budget and dots', () => {
  it('without a budget the words and the cells are as before', () => {
    render(<SegMeter label="CPU" value={40} />);
    const m = screen.getByRole('meter', { name: 'CPU' });
    expect(m.getAttribute('aria-valuetext')).toBe('40%');
    expect(m.hasAttribute('data-over')).toBe(false);
    expect(document.querySelector('[data-budget]')).toBeNull();
    expect(document.querySelector('.ds-segs')?.hasAttribute('data-form')).toBe(false);
  });

  it('budget: the mark sits on the cell where the budget ends', () => {
    expect(budgetCell(60, 10)).toBe(5);
    expect(budgetCell(0, 10)).toBe(0);
    expect(budgetCell(100, 10)).toBe(9);
    expect(budgetCell(50, 4)).toBe(1);
    render(<SegMeter label="Memory" value={40} budget={60} />);
    const cells = [...document.querySelectorAll('.ds-segs__cell')];
    expect(cells.findIndex((c) => c.getAttribute('data-budget') === 'end')).toBe(5);
    expect(screen.getByRole('meter').hasAttribute('data-over')).toBe(false);
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('40%');
  });

  it('budget: past the budget the words say so, not only the colour', () => {
    render(<SegMeter label="Memory" value={70} budget={60} />);
    const m = screen.getByRole('meter');
    expect(m.getAttribute('aria-valuetext')).toBe(`70%, ${OVER_BUDGET_WORD}`);
    expect(m.textContent).toContain(OVER_BUDGET_WORD);
    expect(m.hasAttribute('data-over')).toBe(true);
  });

  it('budget is in the unit of value and max', () => {
    render(<Meter label="Memory" value={12} max={16} budget={8} text="12 of 16 GB" />);
    const m = screen.getByRole('meter');
    expect(m.getAttribute('aria-valuetext')).toBe(`12 of 16 GB, ${OVER_BUDGET_WORD}`);
    expect(
      document.querySelectorAll('.ds-segs__cell')[3]?.getAttribute('data-budget'),
    ).toBe('end');
  });

  it('dots: draws a braille dot form beside the blocks, shown only when Graphs is Dots', () => {
    render(<Meter label="CPU" value={50} dots />);
    expect(document.querySelector('.ds-meterform__blocks .ds-segs')).not.toBeNull();
    const cells = [...document.querySelectorAll('.ds-dotbar__cell')];
    expect(cells).toHaveLength(8);
    expect(cells.map((c) => c.textContent).join('')).toBe('⣿⣿⣿⣿⣀⣀⣀⣀');
    expect(document.querySelector('.ds-dotbar')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(block('.ds-meterform__dots')).toContain('display: none');
    expect(block("[data-graphs='dotted'] .ds-meterform__dots")).toContain(
      'display: contents',
    );
    expect(block("[data-graphs='dotted'] .ds-meterform__blocks")).toContain(
      'display: none',
    );
  });

  it('dots: a partly filled cell and the budget mark are drawn in the dots form too', () => {
    render(<SegMeter label="CPU" value={55} segments={10} budget={30} dots />);
    expect(
      [...document.querySelectorAll('.ds-dotbar__cell')]
        .map((c) => c.textContent)
        .join(''),
    ).toBe('⣿⣿⣿⣿⣿⣤⣀⣀⣀⣀');
    expect(
      document.querySelectorAll('.ds-dotbar__cell')[2]?.getAttribute('data-budget'),
    ).toBe('end');
  });

  it('without dots there is no second form, and no rule of the dots form touches the blocks', () => {
    render(<Meter label="CPU" value={50} />);
    expect(document.querySelector('.ds-meterform, .ds-dotbar')).toBeNull();
  });
});

describe('Spark (component 80): live', () => {
  it('without live there is no pulsing element and the alternative is as before', () => {
    render(<Spark label="Jobs" values={[1, 2, 3]} />);
    expect(document.querySelector('.ds-spark__live')).toBeNull();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Jobs: from 1 to 3, lowest 1, highest 3',
    );
  });

  it('live: the last block is its own element in both forms and the alternative says live', () => {
    render(<Spark label="Jobs" values={[1, 2, 3]} live />);
    const last = document.querySelectorAll('.ds-spark__live');
    expect(last).toHaveLength(2);
    expect(document.querySelector('.ds-spark__blocks')?.textContent).toBe('▁▅█');
    expect(document.querySelector('.ds-spark__blocks .ds-spark__live')?.textContent).toBe(
      '█',
    );
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('(live)');
  });

  it('live: no element for an empty list', () => {
    render(<Spark label="Jobs" values={[]} live />);
    expect(document.querySelector('.ds-spark__live')).toBeNull();
  });

  it('live: the pulse runs only when the person has not asked for reduced motion', () => {
    const at = css.indexOf('animation: ds-spark-live');
    expect(at).toBeGreaterThan(-1);
    // LOOK415 (D793): the Motion setting decides, through `data-motion` on the root, not the media query.
    const rule = css.lastIndexOf(':root', at);
    expect(css.slice(rule, at)).toContain(":root:not([data-motion='off'])");
    expect(css.slice(css.lastIndexOf('/* CRSP473'))).not.toContain(
      'prefers-reduced-motion',
    );
  });
});

describe('ActionBar (component 48): dock', () => {
  it('without dock the bar is as before', () => {
    render(<ActionBar primary={<Button kind="primary">Go</Button>} />);
    expect(
      screen.getByRole('region', { name: 'Actions' }).hasAttribute('data-dock'),
    ).toBe(false);
  });

  it('dock foot: marks the bar; the order, the label and the one primary stay', () => {
    render(
      <ActionBar
        dock="foot"
        status="2 selected"
        secondary={<Button>Cancel</Button>}
        primary={<Button kind="primary">Go</Button>}
      />,
    );
    const bar = screen.getByRole('region', { name: 'Actions' });
    expect(bar.getAttribute('data-dock')).toBe('foot');
    expect([...bar.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Cancel',
      'Go',
    ]);
    expect(bar.querySelectorAll('[data-primary]')).toHaveLength(1);
  });

  it('dock foot: sits above the layout’s status line and spans the window', () => {
    expect(block(".ds-action-bar[data-dock='foot']")).toContain('--ds-foot-height');
    expect(
      block(".ds-frame > .ds-bar-slot > .ds-action-bar[data-dock='foot']"),
    ).toContain('inline-size: 100%');
  });
});
