// LOOK508 (RES26, owner 25 Dec): the Review of Add a machine asks one thing, the kept runners of a Windows or macOS machine, prefilled with
// crsp's estimate; a Linux machine has none. The words are PROPOSAL_WORDS.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JoinReview, keptEstimate } from './JoinReview';

afterEach(cleanup);

const show = (os: 'windows' | 'macos' | 'linux', onKept = vi.fn()) =>
  render(
    <JoinReview
      name="box"
      address={undefined}
      os={os}
      arch="x64"
      way="a link"
      plan={undefined}
      kept={keptEstimate(os)}
      onKept={onKept}
    />,
  );

describe('Add a machine, Review: the runners question', () => {
  it('a Windows machine is asked for its kept runners, with the estimate in the help', () => {
    const onKept = vi.fn();
    show('windows', onKept);
    const kept = screen.getByRole<HTMLSelectElement>('combobox', {
      name: 'Kept Windows runners',
    });
    expect([...kept.options].map((o) => o.text)).toEqual([
      'None for now',
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(kept.value).toBe('2');
    expect(
      screen.getByText(
        'About 2, from the CPUs and memory crsp expects this machine to have. It is checked again when the machine has joined.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Size per job' })).toBeTruthy();
    expect(
      screen.getByText(/Linux jobs run in a fresh container each time/),
    ).toBeTruthy();
    expect(
      screen.getByText("Change this later on the machine's Runners tab."),
    ).toBeTruthy();
    fireEvent.change(kept, { target: { value: '3' } });
    expect(onKept).toHaveBeenCalledWith({ count: 3, size: 'medium' });
  });

  it('None for now hides the size; a macOS machine has 1 at most', () => {
    cleanup();
    render(
      <JoinReview
        name="mac"
        address={undefined}
        os="macos"
        arch="arm64"
        way="a link"
        plan={undefined}
        kept={{ count: 0, size: 'medium' }}
        onKept={() => undefined}
      />,
    );
    const kept = screen.getByRole<HTMLSelectElement>('combobox', {
      name: 'Kept macOS runners',
    });
    expect([...kept.options].map((o) => o.text)).toEqual(['None for now', '1']);
    expect(screen.queryByRole('combobox', { name: 'Size per job' })).toBeNull();
  });

  it('a Linux machine has no question, only the sentence', () => {
    show('linux');
    expect(screen.queryByRole('combobox', { name: /Kept/ })).toBeNull();
    expect(
      screen.getByText(
        'Linux jobs run in a fresh container each time. crsp works out how many run at once.',
      ),
    ).toBeTruthy();
  });
});
