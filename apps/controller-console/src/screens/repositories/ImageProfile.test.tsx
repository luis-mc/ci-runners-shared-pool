// CRSP457 (registry R5.77, R5.78; owner decision D197): the repository page lets the owner pick the image profile and
// shows the layers it adds, so comics-organizer takes Rust and cross builds and gets LLVM. The button that starts the
// save is off until a choice changes, says why, and is busy while the save runs.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { layersLine } from './ImageProfile';
import { renderApp as baseRenderApp, repository, signedIn } from '../../testing/mock';

// LOOK94: Terminal lists one row per job; this file tests the list of runs the other layouts keep.
const renderApp: typeof baseRenderApp = (api, path, opts = {}) =>
  baseRenderApp(api, path, { layout: 'neon', ...opts });

afterEach(cleanup);

const layer = { id: 'llvm', name: 'LLVM cross-compiler', purpose: 'clang-cl' };
const base = {
  id: 'base',
  title: 'Base',
  kind: 'standard',
  layers: [],
  toolchains: [],
  services: [],
  repositories: [],
};
const rust = {
  id: 'rust-cross',
  title: 'Rust and cross builds',
  kind: 'standard',
  layers: [layer],
  toolchains: [{ tool: 'rust', version: '1.84.0' }],
  services: [
    { name: 'redis', image: 'redis:7' },
    { name: 'postgres', image: 'postgres:16' },
  ],
  repositories: [],
};

const go = {
  id: 'go',
  title: 'Go',
  kind: 'standard',
  layers: [],
  toolchains: [{ tool: 'go', version: '1.24.0' }],
  services: [],
  repositories: [],
};
const node = {
  id: 'node-web',
  title: 'Node and web',
  kind: 'standard',
  layers: [],
  toolchains: [
    { tool: 'node', version: '22.11.0' },
    { tool: 'pnpm', version: '10.34.5' },
  ],
  services: [],
  repositories: [],
};
const python = {
  id: 'python',
  title: 'Python',
  kind: 'standard',
  layers: [],
  toolchains: [{ tool: 'python', version: '3.13.0' }],
  services: [],
  repositories: [],
};

function world(chosen: string) {
  const r = repository({
    full_name: 'luis-mc/comics-organizer',
    owner: 'luis-mc',
    name: 'comics-organizer',
  });
  return signedIn()
    .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
    .on('GET', '/api/v1/repositories/:id', r)
    .on('GET', '/api/v1/repositories/:id/image-profile', {
      chosen,
      profile: chosen === 'rust-cross' ? rust : base,
      choices: [base, rust, go, node, python],
    });
}
const pane = async () => {
  const heading = await screen.findByRole('heading', { level: 2, name: 'Image profile' });
  // The form copies the saved choice into its state in an effect after it mounts. That effect runs on the next
  // scheduler tick, so a click that comes first is overwritten by it (the radio snaps back). Let it run first.
  await act(async () => {});
  return heading.closest('.ds-pane') as HTMLElement;
};

describe('layersLine (CRSP620)', () => {
  it('names the toolchains of Go, Node and Python and never says no layers', () => {
    expect(layersLine(go)).toBe('Adds Go 1.24.0.');
    expect(layersLine(node)).toBe('Adds Node 22.11.0, pnpm 10.34.5.');
    expect(layersLine(python)).toBe('Adds Python 3.13.0.');
    expect(layersLine(rust)).toBe('Adds Rust 1.84.0, LLVM cross-compiler.');
    expect(layersLine(base)).toBe('Adds nothing.');
  });
});

describe('Image profile pane', () => {
  it('shows the layers of each profile and picks rust-cross for the repository', async () => {
    const a = world('').on('PUT', '/api/v1/repositories/:id/image-profile', {
      chosen: 'rust-cross',
      profile: rust,
      choices: [base, rust],
    });
    renderApp(a, '/pool/repositories/luis-mc/comics-organizer?tab=runners');
    const p = await pane();
    expect(within(p).getAllByText('Adds nothing.').length).toBeGreaterThan(0);
    expect(within(p).getByText('Adds Rust 1.84.0, LLVM cross-compiler.')).toBeTruthy();
    expect(within(p).getByText('Starts no services.')).toBeTruthy();
    const use = within(p).getByRole<HTMLButtonElement>('button', {
      name: 'Use this profile',
    });
    expect(use.disabled).toBe(true);
    fireEvent.click(within(p).getByRole('radio', { name: /Rust and cross builds/ }));
    expect(
      await within(p).findByText(
        'Starts redis (redis:7), postgres (postgres:16).',
        {},
        { timeout: 5000 },
      ),
    ).toBeTruthy();
    await waitFor(() => expect(use.disabled).toBe(false));
    fireEvent.click(use);
    await waitFor(() =>
      expect(a.count('PUT', '/api/v1/repositories/7/image-profile')).toBe(1),
    );
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      profile_id: 'rust-cross',
    });
    expect(
      await within(p).findByText(
        'Image profile saved. The pool image builds again with its layers.',
      ),
    ).toBeTruthy();
  });

  it('lets crsp decide again by sending an empty profile', async () => {
    const a = world('rust-cross').on('PUT', '/api/v1/repositories/:id/image-profile', {
      chosen: '',
      profile: base,
      choices: [base, rust],
    });
    renderApp(a, '/pool/repositories/luis-mc/comics-organizer?tab=runners');
    const p = await pane();
    const use = within(p).getByRole<HTMLButtonElement>('button', {
      name: 'Use this profile',
    });
    fireEvent.click(within(p).getByRole('radio', { name: /Let crsp decide/ }));
    await waitFor(() => expect(use.disabled).toBe(false));
    fireEvent.click(use);
    await waitFor(() =>
      expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ profile_id: '' }),
    );
  });
});
