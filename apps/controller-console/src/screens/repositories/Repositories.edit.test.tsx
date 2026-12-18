// LOOK21 (UX-71, component 48): the repository form counts its changes, marks each changed field, keeps Save and
// Cancel off until a change, Cancel puts the saved values back, and leaving with changes asks first. LOOK429: the form is the
// Policy tab now (D726); the fields that change are the two overrides (D777: Maximum parallel jobs, Priority), set from a row menu
// and on the number keypad. Labels, Runner groups and the fork switch are gone (D776, D781).
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createApiClient } from '@crsp/contract';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import { FakeEventSource, repository, signedIn, type MockApi } from '../../testing/mock';

afterEach(cleanup);

const api = (): MockApi => {
  const r = repository();
  return signedIn()
    .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
    .on('GET', '/api/v1/repositories/:id', r);
};

function renderRouted(a: MockApi) {
  FakeEventSource.reset();
  const client = createApiClient('http://controller.test', a.fetch as typeof fetch);
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <App client={client} eventSource={(url) => new FakeEventSource(url)} />,
      },
    ],
    { initialEntries: ['/pool/repositories/octo/app?tab=policy'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const crumb = () =>
  within(screen.getByRole('navigation', { name: 'You are here' })).getByRole('link', {
    name: 'Repositories',
  });
const marks = () => document.querySelectorAll('[data-changed]').length;
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

/** The repository page draws its title while it loads (RES21 B18): wait for the data, not for the title. */
async function repoHeading(name: string) {
  const heading = await screen.findByRole('heading', { level: 1, name });
  await waitFor(() => expect(screen.queryByText(/Loading the repository/)).toBeNull());
  return heading;
}

/** A number is set on the keypad of its field: the first key replaces the value, Done closes it. */
async function typeNumber(field: RegExp, keys: string[]) {
  fireEvent.click(await screen.findByRole('button', { name: field }));
  const dialog = await screen.findByRole('dialog');
  for (const k of keys) fireEvent.click(within(dialog).getByRole('button', { name: k }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

// The mock repository keeps 2 parallel jobs (the default is 6), so its Maximum parallel jobs field is shown at once; Priority
// (10, the default) shows as a row until Override is chosen from its row menu.
const maxField = () => screen.findByRole('button', { name: /^Maximum parallel jobs/ });

describe('Repository form edit bar', () => {
  it('starts clean: no count, no marks, Save and Cancel off', async () => {
    renderRouted(api());
    await repoHeading('app');
    await maxField();
    expect(screen.queryByText(/Unsaved changes/)).toBeNull();
    expect(marks()).toBe(0);
    expect(button('Save').disabled).toBe(true);
    expect(button('Cancel').disabled).toBe(true);
  });

  it('counts changes and marks only the changed fields', async () => {
    renderRouted(api());
    await repoHeading('app');
    await maxField();
    await typeNumber(/^Maximum parallel jobs/, ['4']);
    expect(await screen.findByText('Unsaved changes (1)')).toBeTruthy();
    expect(marks()).toBe(1);
    expect((await maxField()).closest('[data-changed]')).toBeTruthy();
    // Priority is not a field until its override is chosen; then it is not marked until its value changes.
    fireEvent.click(screen.getAllByRole('button', { name: 'Override' })[1]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Override priority' }));
    const priority = await screen.findByRole('button', { name: /^Priority/ });
    expect(priority.closest('[data-changed]')).toBeNull();
    await typeNumber(/^Priority/, ['3']);
    expect(await screen.findByText('Unsaved changes (2)')).toBeTruthy();
    expect(marks()).toBe(2);
    expect(button('Save').disabled).toBe(false);
    expect(button('Cancel').disabled).toBe(false);
  });

  it('Cancel puts the saved values back and stays on the page', async () => {
    const router = renderRouted(api());
    await repoHeading('app');
    await maxField();
    const was = (await maxField()).textContent;
    await typeNumber(/^Maximum parallel jobs/, ['9']);
    expect((await maxField()).textContent).not.toBe(was);
    fireEvent.click(button('Cancel'));
    await waitFor(() => expect(marks()).toBe(0));
    expect((await maxField()).textContent).toBe(was);
    expect(button('Save').disabled).toBe(true);
    expect(router.state.location.pathname).toBe('/pool/repositories/octo/app');
  });

  it('asks before a link leaves with changes: Keep editing stays, Discard leaves', async () => {
    const router = renderRouted(api());
    await repoHeading('app');
    await maxField();
    await typeNumber(/^Maximum parallel jobs/, ['9']);
    const changed = (await maxField()).textContent;
    fireEvent.click(crumb());
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByText('Discard changes?')).toBeNull());
    expect(router.state.location.pathname).toBe('/pool/repositories/octo/app');
    expect((await maxField()).textContent).toBe(changed);
    fireEvent.click(crumb());
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/pool/repositories'),
    );
  });

  it('does not ask when nothing changed', async () => {
    const router = renderRouted(api());
    await repoHeading('app');
    await maxField();
    fireEvent.click(crumb());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/pool/repositories'),
    );
    expect(screen.queryByText('Discard changes?')).toBeNull();
  });
});
