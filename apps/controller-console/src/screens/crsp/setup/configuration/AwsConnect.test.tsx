// CRSP882: the Connect AWS wizard and the connected view of the AWS tab. The API is a mock: no test reaches AWS.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn, type MockApi } from '../../../../testing/mock';
import { checkRows, nearestRegion } from './AwsConnect';

afterEach(cleanup);

const settings = {
  overflow_targets: [
    { kind: 'github_hosted', enabled: false },
    { kind: 'aws_ec2', enabled: false, label: 'ec2-pool', budget_usd: 40 },
  ],
  overflow_usage: [],
};
const stack = {
  name: 'crsp-aws-ctl1.yaml',
  body: 'Description: x',
  sha256: 'abc123',
  open_url: 'https://aws.example.com/cloudformation',
};
const seven = (over: Record<number, { state: string; detail?: string }> = {}) =>
  ['session', 'identity', 'region', 'read', 'launch', 'end', 'scope'].map((id, i) => ({
    id,
    label: `Check ${id}`,
    state: 'ok',
    ...over[i],
  }));
const connected = {
  state: 'connected',
  region: 'eu-west-1',
  account_last4: '3333',
  store: 'file',
  checked_at: '2027-01-01T10:00:00Z',
  checks: seven(),
};

const api = (conn: Record<string, unknown> | undefined): MockApi => {
  const a = signedIn().on('GET', '/api/v1/settings', settings);
  return conn ? a.on('GET', '/api/v1/aws/connection', conn) : a;
};

describe('Connect AWS', () => {
  it('starts with the first-run screen and the one primary Start', async () => {
    renderApp(api({ state: 'not_connected' }), '/pool/configuration/aws');
    expect(
      await screen.findByText('Run jobs on AWS when your machines are busy'),
    ).toBeTruthy();
    expect(screen.getByText(/You need an AWS account/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
    // Later steps cannot be pressed.
    const later = screen.getByRole<HTMLButtonElement>('button', { name: /Connecting/ });
    expect(later.disabled).toBe(true);
  });

  it('keeps the AWS switch off with a reason until AWS is connected', async () => {
    renderApp(api({ state: 'not_connected' }), '/pool/configuration/aws');
    const on = await screen.findByRole('switch', { name: 'AWS' });
    expect((on as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText('Connect AWS first.').length).toBeGreaterThan(0);
  });

  it('says the controller cannot start AWS machines when it has no AWS backend', async () => {
    renderApp(api(undefined), '/pool/configuration/aws');
    expect(
      await screen.findByText('This controller cannot start AWS machines.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });

  it('walks Limits, Review, Connecting and Done, and sends no secret', async () => {
    const a = api({ state: 'not_connected' }).on(
      'POST',
      '/api/v1/aws/connection',
      (c) => {
        const b = c.body as { connection_string?: string };
        return b.connection_string
          ? { ...connected }
          : { state: 'connecting', region: 'eu-west-1', stack };
      },
    );
    renderApp(a, '/pool/configuration/aws');
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(await screen.findByLabelText(/^Region/)).toBeTruthy();
    expect(screen.getByText(/2 CPUs, 4 GB, Linux x64/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('The AWS stack will make in your account'),
    ).toBeTruthy();
    expect(screen.getByText('Nothing has changed yet.')).toBeTruthy();
    expect(screen.getByText('Opens no page and changes nothing in AWS.')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Make the key and the AWS file' }),
    );
    expect(await screen.findByText('Waiting for you in AWS')).toBeTruthy();
    expect(screen.getByText(/crsp-aws-ctl1\.yaml\. SHA-256 abc123/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download the AWS file' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Open AWS CloudFormation/ }).getAttribute('href'),
    ).toBe('https://aws.example.com/cloudformation');
    // Test connection waits for a connection string, and says so.
    const test = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Test connection',
    });
    expect(test.disabled).toBe(true);
    expect(
      screen.getAllByText('Paste the connection string from the stack\u2019s Outputs.')
        .length,
    ).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(/^Paste the connection string/), {
      target: { value: 'v=1;account=x;region=eu-west-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('AWS is connected.')).toBeTruthy();
    const begin = a.calls.find((c) => c.method === 'POST')?.body as Record<
      string,
      unknown
    >;
    expect(begin.region).toBeTruthy();
    expect((begin.limits as Record<string, unknown>).max_runners).toBe(2);
    expect(JSON.stringify(a.calls.map((c) => c.body))).not.toMatch(/PRIVATE KEY|secret/i);
  });

  it('shows a failed check on its row with the AWS answer, and the primary becomes Test again', async () => {
    const checks = seven({
      4: { state: 'failed', detail: 'the role may not do this' },
      5: { state: 'skipped' },
      6: { state: 'skipped' },
    });
    renderApp(
      api({
        state: 'failed',
        region: 'eu-west-1',
        reason: 'Starting: the role may not do this',
        checks,
      }),
      '/pool/configuration/aws',
    );
    expect(await screen.findByText('the role may not do this')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Test again' })).toBeTruthy();
    const rows = within(screen.getByRole('list', { name: 'Progress' })).getAllByRole(
      'listitem',
    );
    expect(rows).toHaveLength(7);
    expect(rows[4]?.textContent).toMatch(/failed/);
  });

  it('reads Paused when it reloads while it waits for the connection string', async () => {
    renderApp(
      api({ state: 'connecting', region: 'eu-west-1', stack }),
      '/pool/configuration/aws',
    );
    expect(await screen.findByText(/Waiting for the connection string/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go on' })).toBeTruthy();
  });

  it('reads Done after reload for a stored connection, shows only the last 4 digits, and lets the switch turn on', async () => {
    renderApp(api(connected), '/pool/configuration/aws');
    expect(await screen.findByText('AWS is connected.')).toBeTruthy();
    expect(screen.getByText('ending in 3333')).toBeTruthy();
    expect(screen.getByText('eu-west-1')).toBeTruthy();
    const on = screen.getByRole<HTMLButtonElement>('switch', { name: 'AWS' });
    expect(on.disabled).toBe(false);
  });

  it('asks before it disconnects, names what goes, and disconnects', async () => {
    const a = api(connected).on('DELETE', '/api/v1/aws/connection', {
      state: 'not_connected',
    });
    renderApp(a, '/pool/configuration/aws');
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect AWS' }));
    expect(await screen.findByText('The key on this computer is deleted.')).toBeTruthy();
    expect(screen.getByText('The stack stays in AWS until you delete it.')).toBeTruthy();
    expect(a.count('DELETE', '/api/v1/aws/connection')).toBe(0);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disconnect AWS' }));
    await waitFor(() => expect(a.count('DELETE', '/api/v1/aws/connection')).toBe(1));
    expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy();
  });
});

describe('Connect AWS helpers', () => {
  it('picks the region nearest by time zone', () => {
    expect(nearestRegion('Europe/Lisbon')).toBe('eu-west-1');
    expect(nearestRegion('Europe/Berlin')).toBe('eu-central-1');
    expect(nearestRegion('America/New_York')).toBe('us-east-1');
    expect(nearestRegion('America/Los_Angeles')).toBe('us-west-2');
    expect(nearestRegion('')).toBe('eu-west-1');
  });
  it('draws the checks as progress rows with a word for each', () => {
    const rows = checkRows({
      state: 'failed',
      checks: [
        { id: 'a', label: 'A', state: 'ok' },
        { id: 'b', label: 'B', state: 'failed', detail: 'why' },
      ],
    });
    expect(rows).toEqual([
      { name: 'A', status: 'done' },
      { name: 'B', status: 'failed', detail: 'why' },
    ]);
  });
});
