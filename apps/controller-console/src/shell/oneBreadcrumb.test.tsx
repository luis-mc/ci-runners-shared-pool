// CRSP715 guard (UX-112): the console has ONE breadcrumb, the frame's. A page never draws a second trail
// (`Breadcrumbs`) or a "Back to <parent>" link that repeats the frame's parent step.
import { cleanup, screen } from '@testing-library/react';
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
  for (const at of ['/settings/audit', '/analytics/savings', '/pool/now/runs/100']) {
    it(`${at}: one "You are here" trail and no "Back to" link`, async () => {
      renderApp(signedIn(), at);
      await screen.findAllByRole('heading', { level: 1 });
      expect(screen.getAllByRole('navigation', { name: 'You are here' })).toHaveLength(1);
      expect(screen.queryAllByRole('link', { name: /^(← )?Back to / })).toHaveLength(0);
    });
  }
});
