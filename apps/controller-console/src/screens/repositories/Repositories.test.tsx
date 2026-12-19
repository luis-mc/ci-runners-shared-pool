// R5.21: the repositories screen lists repositories with pool state, labels, limits and variable status; it
// turns the pool on and off and edits the policy.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import { fallbackLabel, jobsNowText } from './Repositories';
import {
  MockApi,
  apiError,
  renderApp,
  repository,
  signedIn,
  viewer,
} from '../../testing/mock';

afterEach(cleanup);
TIMING.planPollMs = 5;

const on = repository({
  id: 8,
  full_name: 'octo/site',
  name: 'site',
  pool_on: true,
  variables: [{ name: 'CRSP_RUNS_ON_LINUX', status: 'wrong', value: 'old' }],
});
const page = (items = [repository(), on]) => ({ items, stale: { stale: false } });

function withRepos(api: MockApi, items = [repository(), on]): MockApi {
  return api.on('GET', '/api/v1/github/repositories', page(items));
}

/** The repository page draws its title while it loads (RES21 B18): wait for the data, not for the title. */
async function repoHeading(name: string) {
  const heading = await screen.findByRole('heading', { level: 1, name });
  await waitFor(() => expect(screen.queryByText(/Loading the repository/)).toBeNull());
  return heading;
}

describe('Repositories list', () => {
  it('says what to do when the App is on no repository', async () => {
    renderApp(withRepos(signedIn(), []), '/pool/repositories');
    expect(
      await screen.findByText(
        'No repositories yet. Install the App on a repository to start.',
      ),
    ).toBeTruthy();
  });

  it('says could not load when the controller fails', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', () =>
      apiError(502, 'github_unavailable', 'GitHub says no.'),
    );
    renderApp(api, '/pool/repositories');
    expect(await screen.findByText(/Could not load repositories\./)).toBeTruthy();
    expect(screen.getByText(/GitHub is not answering\. Try again\./)).toBeTruthy();
  });
});

describe('Repository detail', () => {
  const api = () =>
    withRepos(signedIn()).on('GET', '/api/v1/repositories/:id', (_c, p) =>
      p.id === '8' ? on : repository(),
    );

  it('shows state and variables on About and the policy rows on the Settings tab', async () => {
    renderApp(api(), '/pool/repositories/octo/site?tab=about');
    expect(await repoHeading('site')).toBeTruthy();
    expect(await screen.findByText('CRSP_RUNS_ON_LINUX')).toBeTruthy();
    // D776: no Labels box in the policy; D777: Maximum parallel jobs and Priority are rows.
    expect(screen.queryByRole('textbox', { name: 'Labels' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(await screen.findByText(/^Maximum parallel jobs:/)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Labels' })).toBeNull();
  });

  it('shows where the jobs go now and why (github-integration R5.44)', async () => {
    const hosted = repository({
      id: 9,
      full_name: 'octo/live',
      name: 'live',
      pool_on: true,
      routing: { where: 'hosted', why: 'fallback_on', oses: ['linux'], used_minutes: 12 },
    });
    const waiting = repository({
      id: 10,
      full_name: 'octo/wait',
      name: 'wait',
      pool_on: true,
      routing: {
        where: 'waiting',
        why: 'fallback_off',
        oses: ['windows'],
        used_minutes: 0,
      },
    });
    renderApp(
      withRepos(signedIn(), [hosted, waiting]).on(
        'GET',
        '/api/v1/repositories/:id',
        hosted,
      ),
      '/pool/repositories/octo/live?tab=about',
    );
    expect(await screen.findByText('GitHub-hosted runners')).toBeTruthy();
  });

  it('says why on the repository page and offers no fallback choice (D737)', async () => {
    const wait = repository({
      pool_on: true,
      routing: {
        where: 'waiting',
        why: 'fallback_off',
        oses: ['linux'],
        used_minutes: 0,
      },
    });
    renderApp(
      withRepos(signedIn(), [wait]).on('GET', '/api/v1/repositories/:id', wait),
      '/pool/repositories/octo/app?tab=about',
    );
    await repoHeading('app');
    expect(
      await screen.findByText('No crsp machine for Linux is up. Jobs wait for one.'),
    ).toBeTruthy();
    // D737: no hosted-fallback choice on the repository page; it follows the pool's Where jobs run.
    expect(screen.queryByRole('radio', { name: 'Wait for a crsp machine' })).toBeNull();
  });

  it('has no light runner setting in the policy form (OPS49)', async () => {
    renderApp(api(), '/pool/repositories/octo/app');
    await repoHeading('app');
    expect(screen.queryByRole('checkbox', { name: /light runner/i })).toBeNull();
    expect(screen.queryByText(/RUNS_ON_LIGHT/)).toBeNull();
  });

  it('shows Use pool disabled with the reason when the user lacks GitHub admin rights', async () => {
    const a = withRepos(signedIn()).on(
      'GET',
      '/api/v1/repositories/:id',
      repository({ user_is_github_admin: false }),
    );
    renderApp(a, '/pool/repositories/octo/app');
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Use pool',
    });
    expect(button.disabled).toBe(true);
    // D726, UX-4: the Overview has the next step as its one Turn on button (the step list adds none); both say why they are off.
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Turn on the pool' })
        .disabled,
    ).toBe(true);
    expect(
      screen.getAllByText('You need admin rights on this repository in GitHub.').length,
    ).toBeGreaterThan(0);
  });

  it('keeps a viewer from changing anything', async () => {
    const a = withRepos(signedIn(viewer)).on(
      'GET',
      '/api/v1/repositories/:id',
      repository(),
    );
    renderApp(a, '/pool/repositories/octo/app');
    await repoHeading('app');
    // Save lives on the Settings tab (D726, D816).
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(
      (await screen.findByRole<HTMLButtonElement>('button', { name: 'Save' })).disabled,
    ).toBe(true);
  });
});

describe('Webhook health (RES14)', () => {
  const polling = repository({
    id: 9,
    full_name: 'octo/slow',
    owner: 'octo',
    name: 'slow',
    pool_on: true,
    webhook: {
      mode: 'polling',
      failures_in_a_row: 3,
      last_result: 'failed',
      last_delivery_at: new Date(Date.now() - 5 * 60000).toISOString(),
      polling_since: new Date().toISOString(),
    },
  });
  const healthy = repository({
    id: 10,
    full_name: 'octo/fine',
    owner: 'octo',
    name: 'fine',
    pool_on: true,
    webhook: {
      mode: 'webhook',
      failures_in_a_row: 0,
      last_result: 'ok',
      last_delivery_at: new Date().toISOString(),
    },
  });

  it('says plainly when the App has no webhook (OPS22)', async () => {
    const none = repository({
      id: 11,
      full_name: 'octo/nohook',
      owner: 'octo',
      name: 'nohook',
      pool_on: true,
      webhook: {
        mode: 'webhook',
        failures_in_a_row: 0,
        last_result: 'missed',
        last_delivery_at: new Date().toISOString(),
        webhooks_off: true,
      },
    });
    const a = withRepos(signedIn(), [none]).on('GET', '/api/v1/repositories/:id', none);
    renderApp(a, '/pool/repositories/octo/nohook');
    expect(
      await screen.findByText(/has no webhook, so GitHub tells crsp nothing/),
    ).toBeTruthy();
    expect(screen.queryByText('delivery missed')).toBeNull();
    // OPS25: one link to where the owner turns webhooks on, no GitHub settings hunt.
    expect(
      screen.getByRole('link', { name: 'Turn on webhooks' }).getAttribute('href'),
    ).toBe('/settings/webhooks');
  });

  it('says what a missed delivery means and what to check (OPS22)', async () => {
    const missed = repository({
      id: 12,
      full_name: 'octo/late',
      owner: 'octo',
      name: 'late',
      pool_on: true,
      webhook: {
        mode: 'webhook',
        failures_in_a_row: 1,
        last_result: 'missed',
        last_delivery_at: new Date().toISOString(),
      },
    });
    const a = withRepos(signedIn(), [missed]).on(
      'GET',
      '/api/v1/repositories/:id',
      missed,
    );
    renderApp(a, '/pool/repositories/octo/late');
    expect(await screen.findByText(/did not tell crsp about a job/)).toBeTruthy();
  });

  it('says crsp polls and switches back on a press', async () => {
    const a = withRepos(signedIn(), [polling])
      .on('GET', '/api/v1/repositories/:id', polling)
      .on('PUT', '/api/v1/repositories/:id/webhook-mode', {
        mode: 'webhook',
        failures_in_a_row: 0,
      });
    renderApp(a, '/pool/repositories/octo/slow');
    expect(await screen.findByText(/now polls GitHub for its jobs/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Switch back to webhooks' }));
    await waitFor(() =>
      expect(a.count('PUT', '/api/v1/repositories/9/webhook-mode')).toBe(1),
    );
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ mode: 'webhook' });
  });

  it('draws no notice while deliveries work', async () => {
    const a = withRepos(signedIn(), [healthy]).on(
      'GET',
      '/api/v1/repositories/:id',
      healthy,
    );
    renderApp(a, '/pool/repositories/octo/fine?tab=about');
    await repoHeading('fine');
    expect(screen.queryByText(/now polls GitHub/)).toBeNull();
    expect(await screen.findByText('Last webhook delivery')).toBeTruthy();
  });
});

describe('A repository that left the installation (github-integration R5.22)', () => {
  const left = repository({
    id: 12,
    full_name: 'octo/gone',
    name: 'gone',
    pool_on: false,
    pool_off_reason: 'left_installation',
  });
  const reason =
    "This repository left the GitHub App's installation, so its pool was turned off.";

  it('gives the reason on the repository page', async () => {
    const a = withRepos(signedIn(), [left]).on('GET', '/api/v1/repositories/:id', left);
    renderApp(a, '/pool/repositories/octo/gone');
    expect(await screen.findByText(reason)).toBeTruthy();
  });

  it('gives no reason for a pool an admin turned off', async () => {
    const a = withRepos(signedIn(), [repository()]).on(
      'GET',
      '/api/v1/repositories/:id',
      repository(),
    );
    renderApp(a, '/pool/repositories/octo/app');
    await repoHeading('app');
    expect(screen.queryByText(reason)).toBeNull();
  });
});

describe('Pool setup columns (LOOK64)', () => {
  it('words the fallback label and the jobs now', () => {
    expect(fallbackLabel(repository())).toBe('—');
    const hosted = repository({
      pool_on: true,
      policy: {
        ...repository().policy,
        hosted_fallback: true,
        hosted_labels: { linux: 'ubuntu-latest' },
      },
    });
    expect(fallbackLabel(hosted)).toBe('ubuntu-latest');
    expect(jobsNowText(undefined)).toBe('0 jobs');
    expect(jobsNowText({ running: 1, queued: 0 })).toBe('1 job');
    expect(jobsNowText({ running: 2, queued: 1 })).toBe('3 jobs');
  });
});
