// LOOK-compare112 (prototype `AwsScreen`): Setup > Pool configuration > AWS.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const aws = (over: object = {}) => ({
  overflow_targets: [
    { kind: 'github_hosted', enabled: false },
    { kind: 'aws_ec2', enabled: true, label: 'ec2-pool', budget_usd: 40, ...over },
  ],
  overflow_usage: [{ kind: 'aws_ec2', used_minutes: 90, used_usd: 11.37, priced: true }],
});

describe('AWS tab', () => {
  it('shows the minute limits and keeps them when it saves', async () => {
    const a = signedIn()
      .on('GET', '/api/v1/settings', aws({ cap_minutes: 100, total_cap_minutes: 500 }))
      .on('PATCH', '/api/v1/settings', (c) => c.body);
    renderApp(a, '/pool/configuration/aws');
    expect(await screen.findByText(/Minutes for one repository a month/)).toBeTruthy();
    expect(screen.getByText(/Minutes for all repositories a month/)).toBeTruthy();
    fireEvent.change(await screen.findByLabelText(/^Label/), {
      target: { value: 'ec2-big' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    const body = a.calls.find((c) => c.method === 'PATCH')?.body as {
      overflow_targets: {
        kind: string;
        cap_minutes?: number;
        total_cap_minutes?: number;
      }[];
    };
    const t = body.overflow_targets.find((x) => x.kind === 'aws_ec2');
    expect(t?.cap_minutes).toBe(100);
    expect(t?.total_cap_minutes).toBe(500);
  });

  it('sends the old Settings address to the AWS tab, under the one Pool title', async () => {
    renderApp(signedIn().on('GET', '/api/v1/settings', aws()), '/settings/cloud');
    expect(await screen.findByRole('heading', { name: 'Pool', level: 1 })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'AWS' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Limits' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'AWS machines now' })).toBeTruthy();
    expect(screen.getByText('$11.37')).toBeTruthy();
    expect(screen.queryByText('Send a waiting job away')).toBeNull();
  });

  it('opens while AWS is off and starts with its On switch, which stays off with the reason (LOOK497)', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/settings', aws({ enabled: false })),
      '/pool/configuration/aws',
    );
    expect(await screen.findByText(/^AWS is off, so no job goes to it\./)).toBeTruthy();
    const on = screen.getByRole('switch', { name: 'AWS' });
    expect((on as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('This controller cannot start AWS machines.')).toBeTruthy();
  });

  it('saves the label with the tab Save', async () => {
    const a = signedIn()
      .on('GET', '/api/v1/settings', aws())
      .on('PATCH', '/api/v1/settings', (c) => c.body);
    renderApp(a, '/pool/configuration/aws');
    const label = await screen.findByLabelText(/^Label/);
    fireEvent.change(label, { target: { value: 'ec2-big' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    const body = a.calls.find((c) => c.method === 'PATCH')?.body as {
      overflow_targets: { kind: string; budget_usd?: number; label?: string }[];
    };
    const t = body.overflow_targets.find((x) => x.kind === 'aws_ec2');
    expect(t?.budget_usd).toBe(40);
    expect(t?.label).toBe('ec2-big');
  });

  it('refuses to save an empty label while AWS is on', async () => {
    const a = signedIn()
      .on('GET', '/api/v1/settings', aws())
      .on('PATCH', '/api/v1/settings', (c) => c.body);
    renderApp(a, '/pool/configuration/aws');
    const label = await screen.findByLabelText(/^Label/);
    fireEvent.change(label, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('AWS needs a label while it is on.')).toBeTruthy();
    expect(a.count('PATCH', '/api/v1/settings')).toBe(0);
  });
});
