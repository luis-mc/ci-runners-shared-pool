// @vitest-environment jsdom
// Component 106 (CRSP518): choice chips are a real radio group with arrow keys, Space, three selected marks,
// disabled chips with their reason, and a row that wraps between chips on a narrow screen.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChoiceChips, type ChipChoice } from './ChoiceChips';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const OS: ChipChoice[] = [
  { value: 'linux', label: 'Linux' },
  { value: 'windows', label: 'Windows' },
  { value: 'macos', label: 'macOS' },
];

function Harness({
  choices = OS,
  start = 'linux',
}: {
  choices?: ChipChoice[];
  start?: string;
}) {
  const [v, setV] = useState(start);
  return (
    <ChoiceChips
      label="Operating system of the machine"
      help="Pick the system it has."
      value={v}
      choices={choices}
      onChange={setV}
    />
  );
}

describe('ChoiceChips (component 106)', () => {
  it('is a radio group named by its label, described by its help', () => {
    render(<Harness />);
    const group = screen.getByRole('group', { name: 'Operating system of the machine' });
    expect(group.tagName).toBe('FIELDSET');
    expect(group.getAttribute('aria-describedby')).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(new Set(radios.map((r) => (r as HTMLInputElement).name)).size).toBe(1);
    expect(screen.getByRole('radio', { name: 'Linux' })).toBeTruthy();
  });

  it('marks the chosen chip by more than colour: checked, data-selected and bold', () => {
    const { container } = render(<Harness start="windows" />);
    const chosen = container.querySelector('.ds-chip[data-selected]');
    expect(chosen?.textContent).toBe('Windows');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Windows' }).checked).toBe(
      true,
    );
    expect(container.querySelectorAll('.ds-chip[data-selected]')).toHaveLength(1);
    const rule = /\.ds-chip\[data-selected\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    // LOOK226: the outline (border colour and an inset outline) in the accent colour, no solid fill.
    expect(rule).toMatch(/border-color:[^;]*--ds-color-primary/);
    expect(rule).toMatch(/outline:[^;]*--ds-color-primary/);
    expect(rule).toMatch(/font-weight:\s*var\(--ds-weight-bold\)/);
  });

  it('a click anywhere on the chip chooses it', () => {
    const { container } = render(<Harness />);
    fireEvent.click(screen.getByText('macOS'));
    expect(container.querySelector('.ds-chip[data-selected]')?.textContent).toBe('macOS');
  });

  it('arrow keys move and choose; Space chooses the focused chip', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Linux' }));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Windows' }));
    expect(container.querySelector('.ds-chip[data-selected]')?.textContent).toBe(
      'Windows',
    );
    await user.keyboard('{ArrowLeft}');
    expect(container.querySelector('.ds-chip[data-selected]')?.textContent).toBe('Linux');
    screen.getByRole('radio', { name: 'macOS' }).focus();
    await user.keyboard(' ');
    expect(container.querySelector('.ds-chip[data-selected]')?.textContent).toBe('macOS');
  });

  it('a disabled chip cannot be chosen and says why', () => {
    const choices = [
      ...OS.slice(0, 2),
      { ...OS[2]!, disabledReason: 'Not offered yet.' },
    ];
    const { container } = render(<Harness choices={choices} />);
    const mac = screen.getByRole<HTMLInputElement>('radio', { name: 'macOS' });
    expect(mac.disabled).toBe(true);
    fireEvent.click(screen.getByText('macOS'));
    expect(container.querySelector('.ds-chip[data-selected]')?.textContent).toBe('Linux');
    expect(container.querySelector('.ds-chip[data-disabled]')?.textContent).toBe('macOS');
    expect(screen.getByText('macOS: Not offered yet.')).toBeTruthy();
  });

  it('an error marks the group invalid and is said under the row', () => {
    render(
      <ChoiceChips
        label="System"
        value=""
        choices={OS}
        onChange={() => {}}
        error="Pick one."
      />,
    );
    const group = screen.getByRole('group', { name: 'System' });
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(group.getAttribute('aria-describedby')).toContain(
      screen.getByText('Pick one.').id,
    );
  });

  it('narrow screens: the row wraps between chips and a chip never wraps inside', () => {
    const row = /\.ds-chips__row\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(row).toMatch(/flex-wrap:\s*wrap/);
    const chip = /\.ds-chip\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(chip).toMatch(/white-space:\s*nowrap/);
    expect(chip).toMatch(/flex:\s*none/);
    expect(chip).toMatch(/--ds-target-min/);
  });
});
