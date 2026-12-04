import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { contrastRatio, parseColor } from '../../../../../scripts/design/contrast';
import { TERMINAL_LAYOUT, defaultThemeAlias } from '../registry';
import { THEME_CHOICES } from '../../themes';
import { Frame as ShellFrame } from '../../components/Shell';
import { MachineCardFormContext, useMachineCardForm } from '../machineCard';
import { Frame } from './Frame';
import { Preview } from './Preview';
import { CURRENT_DEFAULT_THEME } from './theme';

afterEach(cleanup);

describe('Terminal layout (current)', () => {
  it('is registered with its own Frame, Preview and default theme', () => {
    expect(TERMINAL_LAYOUT.Frame).toBe(Frame);
    expect(TERMINAL_LAYOUT.Preview).toBe(Preview);
    expect(ShellFrame).toBe(Frame);
    expect(TERMINAL_LAYOUT.theme).toBe(CURRENT_DEFAULT_THEME.themeId);
    expect(THEME_CHOICES.map((t) => t.id)).toContain(CURRENT_DEFAULT_THEME.themeId);
    expect(CURRENT_DEFAULT_THEME.id).toBe(defaultThemeAlias('current'));
    expect(CURRENT_DEFAULT_THEME.name).toBe('Terminal (Default)');
  });

  it('arranges its own page bodies and draws the jobs one row per job (LOOK116)', () => {
    expect(TERMINAL_LAYOUT.jobsView).toBe(true);
    expect(Object.keys(TERMINAL_LAYOUT.screens ?? {}).sort()).toEqual([
      'addMachine',
      'jobs',
      'machine',
      'machines',
      'run',
      'runner',
      'suggestions',
    ]);
  });

  it('gives its pages the terminal machine card form (LOOK116)', () => {
    function Form() {
      return <p>{useMachineCardForm()}</p>;
    }
    render(
      <Frame header={<header>h</header>} menu={<nav>m</nav>}>
        <Form />
      </Frame>,
    );
    expect(screen.getByText('terminal')).toBeTruthy();
    expect(MachineCardFormContext).toBeTruthy();
  });

  it('places every slot: header, menu, banner, strip, page, bar slot, status, hints', () => {
    const { container } = render(
      <Frame
        header={<header>h</header>}
        menu={<nav>m</nav>}
        banner={<p>b</p>}
        strip={<p>s</p>}
        status={<footer>st</footer>}
        hints={<footer>hi</footer>}
      >
        <p>page</p>
      </Frame>,
    );
    const text = container.textContent;
    expect(text).toBe('hmbspagesthi');
    expect(container.querySelector('main#main .ds-main, main#main')).not.toBeNull();
    expect(container.querySelector('.ds-bar-slot')).not.toBeNull();
    expect(container.querySelector('.ds-frame')?.getAttribute('data-menu')).toBeNull();
  });

  it('puts the menu in a column beside the page for a rail', () => {
    const { container } = render(
      <Frame header={<header>h</header>} menu={<nav>m</nav>} menuPlacement="rail">
        <p>page</p>
      </Frame>,
    );
    expect(container.querySelector('.ds-frame')?.getAttribute('data-menu')).toBe('rail');
    expect(container.querySelector('.ds-frame__body > nav')).not.toBeNull();
    expect(container.querySelector('.ds-frame__page main')).not.toBeNull();
  });

  it('draws a picture of the default theme in both modes', () => {
    for (const mode of ['dark', 'light'] as const) {
      render(<Preview mode={mode} />);
      expect(screen.getByRole('img', { name: `Terminal, ${mode}` })).toBeTruthy();
      cleanup();
    }
  });

  it('keeps the text on each state fill at 4.5:1 in dark and light', () => {
    for (const p of [CURRENT_DEFAULT_THEME.dark, CURRENT_DEFAULT_THEME.light]) {
      const pairs: [string, string][] = [
        [p.onok, p.done],
        [p.onwaiting, p.needs],
        [p.onproblem, p.problem],
        [p.onnote, p.note],
      ];
      for (const [text, fill] of pairs) {
        const t = parseColor(text);
        const f = parseColor(fill);
        expect(t && f).toBeTruthy();
        expect(contrastRatio(t!, f!)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('scopes its CSS under the root class and has a reduced-motion block (UX-106)', () => {
    const css = readFileSync(join(import.meta.dirname, 'current.css'), 'utf8').replace(
      /\/\*[\s\S]*?\*\//g,
      '',
    );
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain(`.${TERMINAL_LAYOUT.rootClass}`);
  });
});
