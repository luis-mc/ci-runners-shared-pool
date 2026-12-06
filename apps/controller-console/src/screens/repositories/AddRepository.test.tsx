// LOOK189: the Add a repository page's words and rules, and the cloud fallback pane of a repository.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { repository } from '../../testing/mock';
import { HOW_CHOICES, PR_STEPS, prAt, whyNotPicked } from './AddRepository';
import { hostedStart } from './fallback';
import { RepoCloud, cloudSummary } from './RepoCloud';

afterEach(cleanup);

describe('Add a repository', () => {
  it('disables a repository that is on the pool or archived, and says why', () => {
    expect(whyNotPicked(repository({ pool_on: true }))).toBe('Already on the pool.');
    expect(whyNotPicked(repository({ archived: true }))).toBe(
      'Archived on GitHub: it cannot run jobs.',
    );
    expect(whyNotPicked(repository({ pool_on: false }))).toBeUndefined();
  });

  it('offers two ways to change runs-on and no merge from crsp (Q-S3)', () => {
    expect(HOW_CHOICES.map((c) => c.value)).toEqual(['pr', 'self']);
    expect(HOW_CHOICES[0].description).toContain('on GitHub');
    expect(PR_STEPS).toHaveLength(4);
  });

  it('counts the pull request steps done from the phases', () => {
    const base = { repository_id: 7, full_name: 'octo/app' };
    expect(prAt(undefined)).toBe(0);
    expect(
      prAt({
        ...base,
        state: 'error',
        pr: { state: 'opened', phases: [{ id: 'branch', done: true }] },
      }),
    ).toBe(2);
    expect(prAt({ ...base, state: 'opened', number: 3 })).toBe(PR_STEPS.length);
  });
});

describe('Cloud overflow of a repository', () => {
  it('draws the setting under its console title', () => {
    const r = repository({ pool_on: true });
    expect(cloudSummary(r)).toBe('Waits for a crsp machine.');
    expect(cloudSummary(repository({ pool_on: false }))).toBe(
      'The pool is off for this repository.',
    );
    render(<RepoCloud r={r} value={hostedStart(r)} onChange={() => undefined} />);
    expect(screen.getByText('When no crsp machine can take these jobs')).toBeTruthy();
  });
});
