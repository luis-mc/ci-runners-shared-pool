// LOOK349: Message onDismiss (the banner a page lets the person hide) and JobLog's page link and page-owned search.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobLog } from './JobLog';
import { Message } from './Message';

afterEach(cleanup);

describe('Message onDismiss', () => {
  it('shows a Hide button that calls the page and keeps the message in the page hands', () => {
    const onDismiss = vi.fn();
    render(
      <Message tone="problem" onDismiss={onDismiss}>
        Job failed.
      </Message>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide this problem' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Job failed.')).toBeTruthy();
  });
});

describe('JobLog wrapper', () => {
  const steps = [
    {
      n: 1,
      name: 'Build',
      kind: 'ok',
      stateWord: 'passed',
      time: '1 s',
      lineCount: 1,
      items: [{ type: 'line', line: { no: 1, ts: '', kind: 'out', text: 'hello' } }],
    },
  ] as never;
  const base = {
    jobId: 7,
    name: 'build',
    kind: 'ok',
    stateWord: 'passed',
    sub: 'passed',
    steps,
    emptyText: 'No log yet',
  } as const;

  it('links the job page once in the header', () => {
    render(
      <MemoryRouter>
        <JobLog {...base} pageLink="/runs/1/jobs/7" />
      </MemoryRouter>,
    );
    const a = screen.getByRole('link', { name: /Open job page/ });
    expect(a.getAttribute('href')).toBe('/runs/1/jobs/7');
  });

  it('search none hides the own search box', () => {
    render(
      <MemoryRouter>
        <JobLog {...base} search="none" highlight="hel" />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
