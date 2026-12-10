// CRSP715 guard (UX-112): the console has ONE breadcrumb, the frame's. A page never draws a second trail
// (`Breadcrumbs`) or a "Back to <parent>" link that repeats the frame's parent step.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../testing/mock';

afterEach(cleanup);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

describe('no page draws its own trail', () => {
  const root = join(__dirname, '..');
  for (const file of sources(root)) {
    const text = readFileSync(file, 'utf8');
    it(`${file.slice(root.length + 1)} has no Breadcrumbs and no Back to <parent> link`, () => {
      expect(text).not.toMatch(/\bBreadcrumbs\b/);
      // A link (not a wizard's own Done button) whose words are "Back to <parent>".
      expect(text).not.toMatch(
        /<(?:Link|LinkButton|TextLink|a)\b[^>]*>\s*(?:←\s*)?Back to\b/,
      );
    });
  }
});

describe('the frame draws the one trail on a page', () => {
  // LOOK238: a top page of an area or a tab of it has no trail; the pages below one keep it. LOOK258 (owner, 09 Dec
  // 18:40): the trail shows from three steps, so `/analytics/tests` (an area and its page) has none.
  it('/analytics/tests: no trail, it is already lit in the menu', async () => {
    renderApp(signedIn(), '/analytics/tests');
    await screen.findAllByRole('heading', { level: 1 });
    expect(screen.queryAllByRole('navigation', { name: 'You are here' })).toHaveLength(0);
    expect(screen.queryAllByRole('link', { name: /^(← )?Back to / })).toHaveLength(0);
  });
  for (const at of ['/pool/shared/github', '/runs/100']) {
    it(`${at}: one "You are here" trail and no "Back to" link`, async () => {
      renderApp(signedIn(), at);
      await screen.findAllByRole('heading', { level: 1 });
      // A page that loads as a chunk draws its heading first and its trail with the page: wait for the trail.
      await waitFor(() =>
        expect(screen.getAllByRole('navigation', { name: 'You are here' })).toHaveLength(
          1,
        ),
      );
      expect(screen.queryAllByRole('link', { name: /^(← )?Back to / })).toHaveLength(0);
    });
  }
});

describe('the frame draws no trail on a top page or a tab (LOOK238)', () => {
  for (const at of [
    '/settings/audit',
    '/analytics/savings',
    '/doctor',
    '/pool/configuration',
    '/pool/machines/issues',
    '/runs',
  ]) {
    it(`${at}: no "You are here" trail`, async () => {
      renderApp(signedIn(), at);
      await screen.findAllByRole('heading', { level: 1 });
      expect(screen.queryAllByRole('navigation', { name: 'You are here' })).toHaveLength(
        0,
      );
    });
  }
});
