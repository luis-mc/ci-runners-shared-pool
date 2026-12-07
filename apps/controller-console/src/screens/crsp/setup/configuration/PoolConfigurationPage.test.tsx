// CRSP734: only "Only my machines" works; the other modes are shown disabled with "Not built yet".
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

describe('Pool configuration', () => {
  it('shows Only my machines chosen and the other modes disabled with the reason', async () => {
    renderApp(signedIn(), '/pool/configuration');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    const mine = await screen.findByRole<HTMLInputElement>('radio', {
      name: /Only my machines/,
    });
    expect(mine.checked).toBe(true);
    expect(screen.getAllByText('Not built yet').length).toBeGreaterThan(0);
  });
});
