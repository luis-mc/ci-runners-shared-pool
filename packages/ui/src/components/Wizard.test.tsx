// @vitest-environment jsdom
// CRSP474: component 4 gains `stepsVariant` (bar, list, rail), a `picture` slot and a `progressList`. The step, lock,
// Stop and busy state stay in the part, so the same wizard harness (scripts/design/wizard-behaviour.ts) must pass in
// all ten states for every variant.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  judgeAll,
  WIZARD_STATES,
  type WizardDriver,
  type WizardSnapshot,
  type WizardState,
} from '../../../../scripts/design/wizard-behaviour';
import {
  Wizard,
  type LiveEvent,
  type WizardPhase,
  type WizardProgressRow,
  type WizardStepsVariant,
} from './Wizard';

afterEach(cleanup);

const NAME = 'Add runners';
const STEPS = ['Machine', 'Review', 'Add', 'Done'] as const;
const VARIANTS: readonly WizardStepsVariant[] = ['bar', 'list', 'rail'];

const PHASE: Record<string, WizardPhase> = {
  loading: 'loading',
  'first-run': 'first-run',
  planning: 'planning',
  'ready-to-review': 'ready-to-review',
  running: 'running',
  paused: 'paused',
  stopped: 'stopped',
  failed: 'failed',
  done: 'done',
  'done-after-reload': 'done-after-reload',
};

function draw(
  state: string,
  variant: WizardStepsVariant | undefined,
  extra: Partial<React.ComponentProps<typeof Wizard>> = {},
) {
  return render(
    <Wizard
      name={NAME}
      steps={STEPS}
      current={state === 'first-run' || state === 'loading' ? 0 : 2}
      phase={PHASE[state] as WizardPhase}
      stepsVariant={variant}
      reading="Reading the machines"
      canStop
      onStop={() => undefined}
      onBack={() => undefined}
      onStep={() => undefined}
      onStartAgain={() => undefined}
      onTryAgain={() => undefined}
      failedAt={2}
      progress={{ text: 'Adding 1 of 2', value: 1, max: 2 }}
      primary={{ label: 'Add runners', onPress: () => undefined, busyLabel: 'Adding' }}
      {...extra}
    >
      <dl>
        <div className="ds-facts__row">
          <dt>Runners</dt>
          <dd>2 added</dd>
        </div>
      </dl>
    </Wizard>,
  );
}

function read(state: WizardState): WizardSnapshot {
  const group = screen.getByRole('group', { name: NAME });
  const steps = Array.from(group.querySelectorAll<HTMLElement>('.ds-steps__item')).map(
    (li) => {
      const b = li.querySelector('button') as HTMLButtonElement;
      return {
        name: (b.textContent ?? '').replace(/^[✓✕\d]+\s*/, ''),
        standing: li.getAttribute('data-standing') as 'done' | 'now' | 'later',
        pressable: !b.disabled && b.getAttribute('aria-disabled') !== 'true',
      };
    },
  );
  const bar = screen.getByRole('region', { name: `${NAME} actions` });
  const buttons = Array.from(
    bar.querySelectorAll<HTMLButtonElement>('.ds-action-bar button'),
  ).map((b) => {
    const describedBy = b.getAttribute('aria-describedby');
    const reason = describedBy
      ? document.getElementById(describedBy)?.textContent
      : undefined;
    const part = b.getAttribute('data-part');
    const role: 'stop' | 'pause' | 'back' | 'other' =
      part === 'stop' || part === 'pause' || part === 'back' ? part : 'other';
    return {
      label: (b.textContent ?? '').trim(),
      primary: b.hasAttribute('data-primary') || part === 'primary',
      disabled: b.disabled,
      ...(reason ? { reason } : {}),
      requestOpen: b.getAttribute('aria-busy') === 'true',
      role,
    };
  });
  const doneEl = group.querySelector('[data-wizard-done]');
  return {
    state,
    steps,
    buttons,
    job: { canStop: state === 'running', canPause: false },
    done: {
      text: (doneEl?.textContent ?? '').trim(),
      counts: group.querySelectorAll('.ds-facts__row').length,
    },
    waitLines: new Set(group.querySelectorAll('[data-wait]')).size,
  };
}

describe('Wizard steps variants: the harness passes in all ten states', () => {
  for (const variant of VARIANTS) {
    it(`${variant}: ten states, later steps cannot be pressed, Stop and busy come from the part`, async () => {
      const driver: WizardDriver = {
        id: `wizard-${variant}`,
        open: (state) => {
          cleanup();
          draw(state, variant);
          return Promise.resolve(read(state));
        },
      };
      expect(await judgeAll([driver], [])).toEqual([]);
    });
  }

  it('the harness names exactly the ten states this test drives', () => {
    expect(Object.keys(PHASE)).toEqual([...WIZARD_STATES]);
  });

  it('the default is the bar and every variant sets its own attribute', () => {
    draw('first-run', undefined);
    expect(
      screen.getByRole('group', { name: NAME }).getAttribute('data-steps-variant'),
    ).toBe('bar');
    for (const v of VARIANTS) {
      cleanup();
      draw('first-run', v);
      expect(
        screen.getByRole('group', { name: NAME }).getAttribute('data-steps-variant'),
      ).toBe(v);
    }
  });

  for (const variant of VARIANTS) {
    it(`${variant}: only a finished step can be pressed, and not while the work runs`, () => {
      const onStep = vi.fn();
      draw('first-run', variant, { current: 2, onStep });
      const steps = screen.getAllByRole('button', { name: /Machine|Review|Add|Done/ });
      const byName = (n: string) =>
        steps.find((b) => b.textContent?.includes(n)) as HTMLButtonElement;
      expect(byName('Machine').disabled).toBe(false);
      expect(byName('Review').disabled).toBe(false);
      expect(byName('Done').disabled).toBe(true);
      fireEvent.click(byName('Done'));
      expect(onStep).not.toHaveBeenCalled();
      fireEvent.click(byName('Review'));
      expect(onStep).toHaveBeenCalledWith(1);
      cleanup();
      draw('running', variant, { current: 2 });
      for (const b of screen.getAllByRole('button', { name: /Machine|Review|Done/ }))
        if (b.closest('.ds-steps')) expect((b as HTMLButtonElement).disabled).toBe(true);
    });
  }
});

describe('Wizard progress list', () => {
  const rows: WizardProgressRow[] = [
    { name: 'Download', status: 'done' },
    { name: 'Install', status: 'active' },
    { name: 'Start', status: 'later' },
    { name: 'Check', status: 'failed' },
  ];
  it('draws a glyph, the name and a state word for every row', () => {
    draw('running', 'bar', { progressList: rows });
    const list = screen.getByRole('list', { name: 'Progress' });
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      '✓Downloaddone',
      '▍Installworking',
      '○Startwaiting',
      '✕Checkfailed',
    ]);
  });
  it('draws nothing for an empty list and while loading', () => {
    draw('running', 'bar', { progressList: [] });
    expect(screen.queryByRole('list', { name: 'Progress' })).toBeNull();
    cleanup();
    draw('loading', 'bar', { progressList: rows });
    expect(screen.queryByRole('list', { name: 'Progress' })).toBeNull();
  });
});

// CRSP809 (D626): a step that was skipped has its own glyph and word, and a primary can be `danger`.
describe('Wizard skipped step and danger primary', () => {
  it('draws a skipped row with its glyph and the word skipped', () => {
    draw('running', 'bar', {
      progressList: [
        { name: 'Stop new jobs', status: 'done' },
        { name: 'Unregister', status: 'skipped' },
      ],
    });
    const rows = [
      ...screen.getByRole('list', { name: 'Progress' }).querySelectorAll('li'),
    ];
    expect(rows.map((li) => li.textContent)).toEqual([
      '✓Stop new jobsdone',
      '–Unregisterskipped',
    ]);
    expect(rows[1]?.getAttribute('data-status')).toBe('skipped');
  });
  it('draws the primary as danger when asked, ready and while it runs, and as primary otherwise', () => {
    for (const state of ['ready-to-review', 'running']) {
      cleanup();
      draw(state, 'bar', {
        primary: {
          label: 'Remove',
          busyLabel: 'Removing',
          onPress: () => undefined,
          kind: 'danger',
        },
      });
      const b = screen.getByRole('button', { name: /^Remov/ });
      expect(b.getAttribute('data-kind')).toBe('danger');
    }
    cleanup();
    draw('ready-to-review', 'bar');
    expect(
      screen.getByRole('button', { name: 'Add runners' }).getAttribute('data-kind'),
    ).toBe('primary');
  });
});

describe('Wizard picture slot', () => {
  it('shows the picture once the wizard is done, decorative, and not before', () => {
    for (const s of ['first-run', 'running', 'failed', 'stopped']) {
      cleanup();
      draw(s, 'bar', { picture: <svg data-testid="pot" /> });
      expect(screen.queryByTestId('pot')).toBeNull();
    }
    for (const s of ['done', 'done-after-reload']) {
      cleanup();
      draw(s, 'bar', { picture: <svg data-testid="pot" /> });
      expect(
        screen
          .getByTestId('pot')
          .closest('.ds-wizard__picture')
          ?.getAttribute('aria-hidden'),
      ).toBe('true');
    }
  });
});

// CRSP497: a failed row says why, and every step can carry one plain sentence of guidance.
describe('Wizard guidance and row detail', () => {
  it('draws the reason of a failed row after its state word', () => {
    draw('running', 'bar', {
      progressList: [{ name: 'me/app', status: 'failed', detail: 'GitHub said no.' }],
    });
    const li = screen.getByRole('list', { name: 'Progress' }).querySelector('li');
    expect(li?.textContent).toBe('✕me/appfailedGitHub said no.');
  });
  it('draws the guide sentence under the steps in every phase but loading', () => {
    draw('first-run', 'bar', { guide: 'Choose the repositories. Nothing changes yet.' });
    expect(
      screen.getByText('Choose the repositories. Nothing changes yet.'),
    ).toBeTruthy();
    cleanup();
    draw('loading', 'bar', { guide: 'Choose the repositories. Nothing changes yet.' });
    expect(
      screen.queryByText('Choose the repositories. Nothing changes yet.'),
    ).toBeNull();
  });
});

describe('Wizard main box (LOOK421, N14)', () => {
  it('holds the step content and the action bar in one box under the step row', () => {
    draw('ready-to-review', undefined);
    const group = screen.getByRole('group', { name: NAME });
    const main = group.querySelector('.ds-wizard__main') as HTMLElement;
    expect(main).toBeTruthy();
    expect(main.parentElement).toBe(group);
    expect(group.firstElementChild?.className).toContain('ds-steps');
    expect(main.querySelector('.ds-wizard__body')).toBeTruthy();
    expect(main.querySelector('.ds-action-bar')).toBeTruthy();
    expect(main.lastElementChild?.className).toContain('ds-action-bar');
  });

  it('holds the box to the column so it cannot scroll sideways at 393 px', () => {
    const css = readFileSync(
      resolve(import.meta.dirname, '..', 'components.css'),
      'utf8',
    );
    const rule = /\.ds-wizard__main\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('min-inline-size: 0');
    expect(rule).toContain('max-inline-size: 100%');
    expect(css).toMatch(/\.ds-wizard\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
  });
});

describe('Wizard noBack and doneSecondary (LOOK369)', () => {
  it('draws no Back button with noBack', () => {
    draw('ready-to-review', undefined, { noBack: true });
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    cleanup();
    draw('ready-to-review', undefined);
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('draws the second action beside Back only on Done', () => {
    const onPress = vi.fn();
    const extra = {
      donePrimary: { label: 'Open overview', onPress: () => undefined },
      doneSecondary: { label: 'Add another machine', onPress },
    };
    draw('done', undefined, extra);
    fireEvent.click(screen.getByRole('button', { name: 'Add another machine' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    cleanup();
    draw('ready-to-review', undefined, extra);
    expect(screen.queryByRole('button', { name: 'Add another machine' })).toBeNull();
  });

  it('draws the live log after the step content at the end, and before it while running', () => {
    const live: LiveEvent[] = [
      {
        machine: { name: 'pc', role: 'controller', os: 'linux' },
        stream: 'stdout',
        line: 'Checking Docker',
        ts: 1,
        phase: 'Check',
        phaseIndex: 0,
        phaseCount: 1,
        phaseWeight: 1,
        pct: null,
      },
    ];
    draw('done', undefined, { live });
    const group = screen.getByRole('group', { name: NAME });
    const step = group.querySelector('.ds-wizard__step') as HTMLElement;
    const log = group.querySelector('.ds-terminal') as HTMLElement;
    expect(
      step.compareDocumentPosition(log) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    cleanup();
    draw('running', undefined, { live });
    const g2 = screen.getByRole('group', { name: NAME });
    const step2 = g2.querySelector('.ds-wizard__step') as HTMLElement;
    const log2 = g2.querySelector('.ds-terminal') as HTMLElement;
    expect(
      step2.compareDocumentPosition(log2) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
  });
});
