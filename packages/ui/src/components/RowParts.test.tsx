// @vitest-environment jsdom
// Components 125 to 128 (LOOK149): trend row, question panes, status row, progress list, code diff, meter row.
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { CodeDiff, ProgressList, StatusRow, StatusRows } from './StatusRow';
import { MeterRow } from './MeterRow';
import { QuestionPanes } from './QuestionPanes';
import { TrendRows } from './TrendRow';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const wrap = (ui: React.ReactNode) => <MemoryRouter>{ui}</MemoryRouter>;

describe('TrendRow', () => {
  it('names the thing as a link, says how it moved in words, and draws 32 bars', () => {
    const { container } = render(
      wrap(
        <TrendRows
          rows={[
            {
              name: 'shop',
              to: '/analytics/repos/shop',
              status: { kind: 'waiting', word: '12% slower' },
              detail: 'median 3 min, 2 flaky',
              label: 'shop run time over the last 14 days',
              values: [1, 2, 3],
              tone: 'needs',
            },
            {
              name: 'api',
              status: { kind: 'ok', word: 'same' },
              label: 'api run time',
              values: [1, 1],
            },
          ]}
        />,
      ),
    );
    expect(screen.getByRole('link', { name: 'shop' }).getAttribute('href')).toBe(
      '/analytics/repos/shop',
    );
    expect(screen.getByText('12% slower')).toBeTruthy();
    expect(container.querySelectorAll('.ds-trend-bars')).toHaveLength(2);
    expect(container.querySelectorAll('.ds-trend-bars__bar')).toHaveLength(64);
    expect(container.querySelector('.ds-trend-bars')?.getAttribute('data-tone')).toBe(
      'needs',
    );
    expect(screen.queryByRole('link', { name: 'api' })).toBeNull();
    expect(css).toMatch(/\.ds-trend-row__head \.ds-status \{[^}]*white-space: nowrap/);
  });
});

describe('QuestionPanes', () => {
  it('draws one pane for each question inside three columns', () => {
    const { container } = render(
      wrap(
        <QuestionPanes
          panes={[
            { title: 'Slower?', count: 2, children: <p>a</p> },
            { title: 'Waiting why?', count: 3, children: <p>b</p> },
            { title: 'Runner or code?', children: <p>c</p> },
          ]}
        />,
      ),
    );
    expect(
      container.querySelector('.ds-pane-columns')?.getAttribute('data-columns'),
    ).toBe('3');
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent?.replace(/\d+$/, '')),
    ).toEqual(['Slower?', 'Waiting why?', 'Runner or code?']);
  });
});

describe('StatusRow, ProgressList, CodeDiff', () => {
  it('a status row says its word, its bold title, its detail, and holds the actions on the right', () => {
    const { container } = render(
      <StatusRows label="Setup">
        <StatusRow
          kind="ok"
          word="ok"
          title="Repository variables are set"
          detail="3 of 3"
          actions={<button type="button">Check again</button>}
        />
        <StatusRow kind="failed" word="problem" title="Webhook" />
      </StatusRows>,
    );
    expect(container.querySelector('b')?.textContent).toBe(
      'Repository variables are set',
    );
    expect(container.querySelector('.ds-row__actions button')?.textContent).toBe(
      'Check again',
    );
    expect(container.querySelectorAll('.ds-row__actions')).toHaveLength(1);
    expect(screen.getByRole('list', { name: 'Setup' })).toBeTruthy();
  });
  it('a progress list says done, now and next in words, politely', () => {
    const { container } = render(
      <ProgressList
        steps={['Join', 'Branch', 'Pull request', 'Merge']}
        at={2}
        label="Steps"
      />,
    );
    expect(
      [...container.querySelectorAll('.ds-status__word')].map((e) => e.textContent),
    ).toEqual(['done', 'done', 'now', 'next']);
    expect(container.querySelector('ul')?.getAttribute('aria-live')).toBe('polite');
  });
  it('all steps done when `at` is past the end', () => {
    const { container } = render(<ProgressList steps={['a', 'b']} at={2} />);
    expect(
      [...container.querySelectorAll('.ds-status__word')].map((e) => e.textContent),
    ).toEqual(['done', 'done']);
  });
  it('a code diff shows the removed and the added line with words for a screen reader', () => {
    const { container } = render(
      <CodeDiff
        label="The runs-on line"
        file=".github/workflows/ci.yml"
        line={12}
        before="runs-on: ubuntu-latest"
        after="runs-on: [self-hosted, crsp-pool]"
      />,
    );
    expect(screen.getByRole('figure', { name: 'The runs-on line' })).toBeTruthy();
    expect(container.querySelector('figcaption')?.textContent).toBe(
      '.github/workflows/ci.yml, line 12',
    );
    expect(container.querySelector('[data-change="removed"]')?.textContent).toBe(
      '-removed runs-on: ubuntu-latest\n',
    );
    expect(container.querySelector('[data-change="added"]')?.textContent).toBe(
      '+added runs-on: [self-hosted, crsp-pool]\n',
    );
  });
});

describe('MeterRow', () => {
  it('draws each meter with its words and its budget; a count has no colour levels', () => {
    render(
      <MeterRow
        meters={[
          {
            key: 'm',
            label: 'Memory',
            value: 90,
            text: 'Memory 90% of the 80% budget',
            budget: 80,
          },
          {
            key: 'r',
            label: 'Runners',
            value: 3,
            max: 4,
            text: 'Runners 3 of 4 busy',
            noLevels: true,
          },
        ]}
      />,
    );
    expect(screen.getAllByRole('meter')).toHaveLength(2);
    expect(
      screen.getByRole('meter', { name: 'Runners' }).getAttribute('data-level'),
    ).toBe('ok');
    expect(
      screen.getByRole('meter', { name: 'Memory' }).getAttribute('aria-valuetext'),
    ).toContain('Memory 90%');
    expect(css).toMatch(/\.ds-meter-row \{[^}]*minmax\(min\(100%, 15rem\), 1fr\)/);
  });
});
