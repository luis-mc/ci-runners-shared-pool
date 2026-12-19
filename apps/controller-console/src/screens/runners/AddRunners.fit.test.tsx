// CRSP813 (runners R5.218, prototype LOOK365): the runner count of Add runners reads the room of the machine. The
// line, the default, the limit and the Next state follow the answer of GET /machines/{id}/runner-fit.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, signedIn } from '../../testing/mock';
import { fullText, overText, roomLine } from './fitWords';
import type { Schemas } from '../../api/api';

afterEach(cleanup);

const page = (items: unknown[]) => ({ items, stale: { stale: false } });
const FIT = '/api/v1/machines/:id/runner-fit';

/** The answer of the controller (runners R5.218): the real wire names. */
function fit(over: Partial<Schemas['RunnerFit']> = {}): Schemas['RunnerFit'] {
  return {
    known: true,
    size: 'medium',
    os: 'linux',
    kind: 'persistent',
    basis: 'measured',
    need: { cpus: 1, memory_gib: 2 },
    held: [],
    reserved_cpus: 0,
    reserved_memory_gib: 0,
    capacity_cpus: 8,
    capacity_memory_gib: 16,
    fits_more: 3,
    recommended: 2,
    reason: 'the most linux jobs that waited or ran at once in the last 7 days is 2',
    reason_code: 'job_history',
    ...over,
  };
}

/** While the budget is not known the controller leaves out the capacity, `fits_more` and `recommended`. */
function unknown(): Schemas['RunnerFit'] {
  const {
    fits_more: _a,
    recommended: _b,
    capacity_cpus: _c,
    capacity_memory_gib: _d,
    ...rest
  } = fit();
  return {
    ...rest,
    known: false,
    basis: 'unknown',
    reason_code: 'budget_unknown',
    reason: 'the budget of this machine is not known yet',
  };
}

const FULL = fit({
  fits_more: 0,
  recommended: 0,
  reason_code: 'no_room',
  reason: 'the memory budget is used up; CPUs are not the limit',
  short: 'memory',
  frees: [
    {
      kind: 'smaller_size',
      size: 'small',
      text: 'choose a smaller size: small needs 1 CPUs and 1 GiB and fits 2',
    },
    {
      kind: 'remove_runner',
      text: 'remove a runner: a medium runner gives back 1 CPUs and 2 GiB',
    },
    { kind: 'larger_budget', text: 'raise the pool budget in Pool configuration' },
  ],
});

const api = (answer: Schemas['RunnerFit'] | (() => unknown)) =>
  signedIn()
    .on('GET', '/api/v1/github/installations', page([]))
    .on('GET', '/api/v1/github/repositories', page([]))
    .on('GET', FIT, typeof answer === 'function' ? answer : answer);

const count = () => screen.getByRole('button', { name: /Runners to add/ });
const next = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Next' });

describe('Add runners count: room', () => {
  it('asks medium, shows the line, starts at the recommendation and limits the box', async () => {
    const a = api(fit());
    renderApp(a, '/pool/runners/add');
    expect(
      await screen.findByText(
        'Room for 3 more medium runners on build-1 (2 GiB and 1 CPU each). Recommended: 2 — the most linux jobs that waited or ran at once in the last 7 days is 2.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Each runner runs one job at a time.')).toBeTruthy();
    await waitFor(() => expect(count().textContent).toBe('2'));
    const q = a.calls.find((c) => c.path === '/api/v1/machines/m1/runner-fit')?.query;
    expect(q?.get('size')).toBe('medium');
    expect(q?.get('kind')).toBe('persistent');
    expect(q?.get('os')).toBe('linux');
    expect(next().disabled).toBe(false);
  });

  it('adds the estimate note while the basis is measuring', async () => {
    renderApp(api(fit({ basis: 'measuring' })), '/pool/runners/add');
    expect(
      await screen.findByText(/\(estimate until 24 h of measurements\)$/),
    ).toBeTruthy();
  });

  it('reads again when the type changes, with the ephemeral label', async () => {
    const a = api(fit());
    renderApp(a, '/pool/runners/add');
    await screen.findByText(/^Room for 3 more/);
    fireEvent.click(screen.getByRole('radio', { name: /Ephemeral/ }));
    await waitFor(() =>
      expect(
        a.calls
          .filter((c) => c.path === '/api/v1/machines/m1/runner-fit')
          .map((c) => c.query.get('kind')),
      ).toEqual(['persistent', 'ephemeral']),
    );
    expect(await screen.findByRole('button', { name: /Most at once/ })).toBeTruthy();
    expect(screen.queryByText('Each runner runs one job at a time.')).toBeNull();
  });
});

// OPS143 D5: an empty pool on a machine with a free share adds a runner, and the size is a field of the page.
describe('Add runners: the size picker', () => {
  it('shows the size words, medium chosen, and Next enabled on an empty pool', async () => {
    renderApp(api(fit({ fits_more: 3, held: [] })), '/pool/runners/add');
    await screen.findByText(/^Room for 3 more medium/);
    expect(screen.getByRole('radio', { name: /Small: up to 2 CPUs, 4 GB/ })).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Medium: up to 4 CPUs, 8 GB/ })
        .checked,
    ).toBe(true);
    expect(
      screen.getByRole('radio', { name: /Large: up to 8 CPUs, 16 GB/ }),
    ).toBeTruthy();
    expect(next().disabled).toBe(false);
  });

  it('asks again for the size picked, and sends it with the plan', async () => {
    const a = api(fit()).on('POST', '/api/v1/runner-plans', () =>
      apiError(409, 'runners_do_not_fit', 'stop here'),
    );
    renderApp(a, '/pool/runners/add');
    await screen.findByText(/^Room for 3 more/);
    fireEvent.click(screen.getByRole('radio', { name: /Small/ }));
    await waitFor(() =>
      expect(
        a.calls
          .filter((c) => c.path === '/api/v1/machines/m1/runner-fit')
          .map((c) => c.query.get('size')),
      ).toEqual(['medium', 'small']),
    );
    await waitFor(() => expect(next().disabled).toBe(false));
    fireEvent.click(next());
    await waitFor(() =>
      expect(a.calls.find((c) => c.path === '/api/v1/runner-plans')?.body).toMatchObject({
        size: 'small',
      }),
    );
  });

  it('offers the smaller size when the medium one does not fit', async () => {
    renderApp(api(FULL), '/pool/runners/add');
    await screen.findByText(/has no room for another medium runner/);
    expect(screen.getByRole('radio', { name: /Small/ })).toBeTruthy();
  });
});

describe('Add runners count: above the room', () => {
  it('disables Next with the reason when the count is above fits_more', async () => {
    renderApp(
      api(fit({ fits_more: 3 })),
      '/pool/runners/add?machine=m1&os=linux&count=5',
    );
    const why = 'build-1 has room for 3 more medium runners; asked for 5.';
    expect((await screen.findAllByText(why)).length).toBeGreaterThan(0);
    expect(next().disabled).toBe(true);
    // The address set the count, so the recommendation does not replace it.
    expect(count().textContent).toBe('5');
  });
});

describe('Add runners count: full', () => {
  it('disables the box and says what is short and what frees room, with a link', async () => {
    renderApp(api(FULL), '/pool/runners/add');
    expect(await screen.findByText(/has no room for another medium runner/)).toBeTruthy();
    expect(count().hasAttribute('disabled')).toBe(true);
    expect(next().disabled).toBe(true);
    expect(screen.getByText(/it is short of memory\./)).toBeTruthy();
    expect(screen.getByText(/raise the pool budget in Pool configuration/)).toBeTruthy();
    const link = screen.getByRole('button', { name: 'Pool configuration' });
    expect(link.getAttribute('href')).toBe('/pool/configuration');
  });
});

describe('Add runners count: not known', () => {
  it('says so and never limits the count', async () => {
    renderApp(api(unknown()), '/pool/runners/add?machine=m1&os=linux&count=9');
    expect(await screen.findByText('Room not known yet.')).toBeTruthy();
    expect(count().hasAttribute('disabled')).toBe(false);
    expect(count().textContent).toBe('9');
    expect(next().disabled).toBe(false);
  });

  it('shows no line and no limit when the answer cannot be read', async () => {
    renderApp(
      api(() => apiError(500, 'internal', 'broken')),
      '/pool/runners/add',
    );
    await screen.findByRole('button', { name: /Runners to add/ });
    expect(screen.queryByText(/^Room for/)).toBeNull();
    expect(next().disabled).toBe(false);
  });
});

describe('Add runners count: the server still refuses', () => {
  it('shows the refusal words on step 1 and reads the room again', async () => {
    const a = api(fit()).on('POST', '/api/v1/runner-plans', () =>
      apiError(
        409,
        'runners_do_not_fit',
        'build-1 has room for 1 more medium runner; asked for 2',
        [
          { kind: 'fits_more', text: '1' },
          { kind: 'asked', text: '2' },
        ],
      ),
    );
    renderApp(a, '/pool/runners/add');
    await screen.findByText(/^Room for 3 more/);
    fireEvent.click(next());
    expect(
      await screen.findByText('build-1 has room for 1 more medium runner; asked for 2.'),
    ).toBeTruthy();
    await waitFor(() => expect(a.count('GET', '/api/v1/machines/m1/runner-fit')).toBe(2));
  });
});

describe('fitWords', () => {
  it('uses the singular for one runner and one CPU', () => {
    const line = roomLine(
      'box',
      fit({
        fits_more: 1,
        recommended: 1,
        need: { cpus: 1, memory_gib: 0.5 },
        reason: 'no job history yet',
      }),
    );
    expect(line).toBe(
      'Room for 1 more medium runner on box (0.5 GiB and 1 CPU each). Recommended: 1 — no job history yet.',
    );
    expect(overText('box', 1, 'medium', 2)).toBe(
      'box has room for 1 more medium runner; asked for 2.',
    );
    expect(fullText('box', { ...FULL, frees: [] })).toBe(
      'box has no room for another medium runner: it is short of memory.',
    );
  });
});
