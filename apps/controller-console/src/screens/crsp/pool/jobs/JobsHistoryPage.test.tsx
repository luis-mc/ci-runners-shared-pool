// CRSP742: Jobs history starts with focus in its search box (component 67: the first act on a list is to search).
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

describe('Jobs history (component 67)', () => {
  it('opens with focus in the search box', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
        .on('GET', '/api/v1/machines', { items: [] }),
      '/jobs/history',
    );
    // The page can be drawn again (a lazy layout or screen arriving) and the new box takes the focus: ask for the
    // box afresh each time instead of holding the first one.
    await waitFor(async () =>
      expect(document.activeElement).toBe(
        await screen.findByRole('textbox', { name: 'Search jobs' }),
      ),
    );
  });
});
