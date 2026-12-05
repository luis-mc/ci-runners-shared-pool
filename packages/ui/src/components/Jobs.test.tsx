// @vitest-environment jsdom
// Component 119 (LOOK149): the state word, one job row and one run block read the same on every screen.
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { JobRow, RunBlock, STATE_KIND, StateWord, type JobRowData } from './Jobs';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const wrap = (ui: React.ReactNode) => <MemoryRouter>{ui}</MemoryRouter>;
const job: JobRowData = {
  state: 'failed',
  name: 'test',
  to: '/pool/now/jobs/7',
  line: 'Failed at step 4 of 6: Run tests',
  where: 'linux-pool on Build box',
  time: 'took 3 min',
};

describe('StateWord', () => {
  it('writes the state as a word with its status kind', () => {
    const { container } = render(<StateWord state="passed" />);
    expect(container.querySelector('[data-status="ok"]')?.textContent).toContain(
      'passed',
    );
    expect(STATE_KIND.waiting).toBe('waiting');
    expect(STATE_KIND.cancelled).toBe('off');
  });
});

describe('JobRow', () => {
  it('links the name, says the line, the place and the time; a failure is the problem tone', () => {
    const { container } = render(
      wrap(
        <ul>
          <JobRow job={job} />
        </ul>,
      ),
    );
    expect(screen.getByRole('link', { name: 'test' }).getAttribute('href')).toBe(
      '/pool/now/jobs/7',
    );
    expect(container.querySelector('.ds-job__line')?.getAttribute('data-tone')).toBe(
      'problem',
    );
    expect(container.querySelector('.ds-job__where')?.textContent).toBe(
      'linux-pool on Build box',
    );
    expect(container.querySelector('.ds-job__time')?.textContent).toBe('took 3 min');
  });
  it('shows the queue line and the run of a waiting job on a mixed list', () => {
    const { container } = render(
      wrap(
        <ul>
          <JobRow
            job={{
              ...job,
              state: 'waiting',
              line: 'Waits for a runner',
              queue: '1st of 2 in line for Build box',
              inRun: '#42',
            }}
          />
        </ul>,
      ),
    );
    expect(container.querySelectorAll('.ds-job__line')).toHaveLength(2);
    expect(container.querySelector('.ds-job__run')?.textContent).toBe(' in #42');
    expect(
      container.querySelector('.ds-job__line')?.getAttribute('data-tone'),
    ).toBeNull();
  });
});

describe('RunBlock', () => {
  it('heads the jobs with the state, the title as a link and the meta line', () => {
    render(
      wrap(
        <RunBlock
          run={{
            state: 'failed',
            title: 'Fix the cart',
            to: '/pool/now/runs/3',
            meta: 'acme/shop · #42 · PR #7',
            jobs: [job],
          }}
        />,
      ),
    );
    expect(screen.getByRole('region', { name: 'Fix the cart' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Fix the cart' }).getAttribute('href')).toBe(
      '/pool/now/runs/3',
    );
    expect(screen.getByText('acme/shop · #42 · PR #7')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });
});

describe('css', () => {
  it('a job row is four columns on a wide screen and three on a phone, never wider than the page', () => {
    expect(css).toMatch(
      /\.ds-job \{[^}]*grid-template-columns: 7\.5em minmax\(0, 1fr\) minmax\(0, 14em\) 7\.5em/,
    );
    expect(css).toMatch(
      /@media \(max-width: 720px\) \{[^@]*\.ds-job \{[^}]*grid-template-areas/,
    );
  });
});
