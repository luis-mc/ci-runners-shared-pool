// CRSP884: Add an AWS machine, the page of one AWS machine, and the AWS row of Add a machine. The API is a mock: no test reaches AWS.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MockApi, apiError, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const connected = {
  state: 'connected',
  region: 'eu-west-1',
  limits: {
    max_runners: 2,
    max_minutes: 60,
    monthly_usd: 20,
    idle_hours: 8,
    instance_types: ['c7a.xlarge', 'c7a.2xlarge', 'c7g.xlarge'],
  },
};
const machine = (over: Record<string, unknown> = {}) => ({
  id: 'cm_1',
  name: 'box',
  kind: 'cloud',
  region: 'eu-west-1',
  type: 'c7a.xlarge',
  arch: 'x64',
  system: 'linux-x64',
  instance: 'i-fake0001',
  state: 'running',
  hourly_usd: 0.2053,
  launched_at: '2027-01-01T10:00:00Z',
  ...over,
});
const fleet = (items: unknown[]) => ({ items, spent_usd: 1.5, monthly_usd: 20 });

function api(conn: Record<string, unknown> = connected, items: unknown[] = []): MockApi {
  return signedIn()
    .on('GET', '/api/v1/aws/connection', conn)
    .on('GET', '/api/v1/aws/machines', fleet(items));
}

describe('Add an AWS machine', () => {
  it('walks System, Size, Review and starts one machine of the chosen size', async () => {
    const a = api().on('POST', '/api/v1/aws/machines', machine());
    renderApp(a, '/pool/machines/add/aws');
    expect(await screen.findByText('Start a machine in your AWS account')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    // System: Linux x64 is picked; only the x64 sizes the owner allowed are offered on the next step.
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    const radios = await screen.findAllByRole('radio');
    expect(radios.map((r) => r.closest('label')?.textContent ?? '').join(' ')).toMatch(
      /c7a\.xlarge/,
    );
    expect(screen.queryByText(/c7g\.xlarge/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText(/About 0\.21 USD an hour/);
    expect(screen.getByText(/estimates at AWS list prices/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start the machine' }));
    await screen.findByText(
      'The machine is starting. It joins the pool in a few minutes.',
    );
    expect(a.calls.find((c) => c.method === 'POST')?.body).toEqual({
      type: 'c7a.xlarge',
      system: 'linux-x64',
    });
  });

  it('offers the Arm64 sizes after Linux Arm64 is picked', async () => {
    renderApp(api(), '/pool/machines/add/aws');
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Linux Arm64' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText(/c7g\.xlarge/);
    expect(screen.queryByText(/c7a\.xlarge/)).toBeNull();
  });

  it('is off while AWS is not connected, with the reason and the way to connect it', async () => {
    renderApp(api({ state: 'not_connected' }), '/pool/machines/add/aws');
    expect(
      (await screen.findAllByText(/AWS is not connected\. Connect it in Setup/)).length,
    ).toBeGreaterThan(0);
    const start = screen.getByRole<HTMLButtonElement>('button', { name: 'Start' });
    expect(start.disabled).toBe(true);
    expect(
      screen.getByRole('link', { name: 'Open the AWS tab' }).getAttribute('href'),
    ).toBe('/pool/configuration/aws');
  });

  it('says the controller’s refusal in its own words and lets the owner try again', async () => {
    const a = api().on(
      'POST',
      '/api/v1/aws/machines',
      apiError(409, 'conflict', 'The most machines at once is reached.'),
    );
    renderApp(a, '/pool/machines/add/aws');
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start the machine' }));
    await screen.findByText(/The most machines at once is reached\./);
  });
});

describe('The page of an AWS machine', () => {
  it('shows the instance, the size and the cost, and asks before it terminates', async () => {
    const a = api(connected, [machine()]).on(
      'POST',
      '/api/v1/machines/:id/terminate',
      machine({ state: 'ended', instance: undefined, ended_by: 'owner' }),
    );
    renderApp(a, '/pool/machines/cloud/cm_1');
    await screen.findByText('i-fake0001');
    expect(screen.getByText('Running')).toBeTruthy();
    expect(screen.getByText('About 0.21 USD an hour')).toBeTruthy();
    expect(screen.getByText('1.50 of 20 USD')).toBeTruthy();
    // There is no Stop.
    expect(screen.queryByRole('button', { name: /^Stop/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Terminate' }));
    const card = await screen.findByText('Terminate this machine?');
    expect(card).toBeTruthy();
    expect(a.count('POST', '/api/v1/machines/cm_1/terminate')).toBe(0);
    const ask = card.closest('section, div') as HTMLElement;
    fireEvent.click(
      within(ask.parentElement as HTMLElement).getAllByRole('button', {
        name: 'Terminate',
      })[0] as HTMLElement,
    );
    await waitFor(() =>
      expect(a.count('POST', '/api/v1/machines/cm_1/terminate')).toBe(1),
    );
  });

  it('offers Start a new machine for an ended machine and no Terminate', async () => {
    const a = api(connected, [
      machine({
        state: 'ended',
        instance: undefined,
        ended_by: 'idle',
        ended_at: '2027-01-01T18:00:00Z',
      }),
    ]).on('POST', '/api/v1/machines/:id/start', machine({ state: 'starting' }));
    renderApp(a, '/pool/machines/cloud/cm_1');
    await screen.findByText(/It had no job for the idle hours\./);
    expect(screen.queryByRole('button', { name: 'Terminate' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start a new machine' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/machines/cm_1/start')).toBe(1));
  });

  it('shows the refusal when a job is running', async () => {
    const a = api(connected, [machine()]).on(
      'POST',
      '/api/v1/machines/:id/terminate',
      apiError(
        409,
        'conflict',
        'A job is running on this machine. Terminate it when the job is done.',
      ),
    );
    renderApp(a, '/pool/machines/cloud/cm_1');
    fireEvent.click(await screen.findByRole('button', { name: 'Terminate' }));
    await screen.findByText('Terminate this machine?');
    const buttons = screen.getAllByRole('button', { name: 'Terminate' });
    fireEvent.click(buttons[buttons.length - 1] as HTMLElement);
    await screen.findByText(/A job is running on this machine\./);
  });

  it('says so for an id that is not an AWS machine', async () => {
    renderApp(api(), '/pool/machines/cloud/cm_none');
    expect(await screen.findByText('There is no such AWS machine.')).toBeTruthy();
  });
});

describe('The AWS row of Add a machine and the AWS tab', () => {
  const scan = {
    id: 's1',
    state: 'done',
    network: '192.168.1.0/24',
    scanned: 254,
    total: 254,
    found: [],
    skipped: 0,
    source: { kind: 'controller' },
  };
  const addApi = (conn: Record<string, unknown>) =>
    api(conn)
      .on('GET', '/api/v1/machines', { items: [] })
      .on('GET', '/api/v1/settings/network-scan', { enabled: true })
      .on('POST', '/api/v1/network-scan', scan)
      .on('GET', '/api/v1/network-scan/:id', scan)
      .on('GET', '/api/v1/network-scan/ignored', { items: [] });

  it('turns the row’s Pick on only while AWS is connected', async () => {
    renderApp(addApi(connected), '/pool/machines/add');
    const row = (await screen.findByText('AWS machine')).closest('tr') as HTMLElement;
    await waitFor(() =>
      expect(
        within(row).getByRole<HTMLButtonElement>('button', { name: /Pick/ }).disabled,
      ).toBe(false),
    );
  });

  it('keeps the row’s Pick off and says to connect AWS first when it is not connected', async () => {
    renderApp(addApi({ state: 'not_connected' }), '/pool/machines/add');
    const row = (await screen.findByText('AWS machine')).closest('tr') as HTMLElement;
    await within(row).findByText('Connect AWS first, in Setup.');
    expect(
      within(row).getByRole<HTMLButtonElement>('button', { name: /Pick/ }).disabled,
    ).toBe(true);
  });

  it('lists the AWS machines on the AWS tab, each with a link to its page, and a link to add one', async () => {
    const a = api(connected, [
      machine(),
      machine({ id: 'cm_2', name: 'other', state: 'ended' }),
    ]).on('GET', '/api/v1/settings', {
      overflow_targets: [{ kind: 'aws_ec2', enabled: false, label: 'x', budget_usd: 40 }],
      overflow_usage: [],
    });
    renderApp(a, '/pool/configuration/aws');
    const table = await screen.findByRole('table', { name: 'AWS machines' });
    expect(within(table).getByRole('link', { name: 'box' })).toBeTruthy();
    expect(within(table).getByText('Ended')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add an AWS machine' })).toBeTruthy();
  });
});
