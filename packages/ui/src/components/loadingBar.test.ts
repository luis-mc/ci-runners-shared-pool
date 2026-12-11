// CRSP788: the progress bar of a state box spans the box. The browser check is e2e/tests/web-console/loading-bar.spec.ts
// (it measures the cells in every layout); this test holds the rule it depends on, so a unit run catches its removal.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const src = readFileSync(join(import.meta.dirname, 'State.tsx'), 'utf8');

describe('the loading bar spans its state box', () => {
  it('the loading part draws the shared Progress directly inside the state box', () => {
    expect(src).toMatch(
      /<div className="ds-state" data-state="loading"[^>]*>[\s\S]*?<Progress /,
    );
  });
  it('the state box is a grid that keeps its items at the start', () => {
    expect(css).toMatch(/\.ds-state \{[^}]*display: grid;[^}]*justify-items: start;/);
  });
  it('a progress bar directly in a state box stretches', () => {
    expect(css).toMatch(/\.ds-state > \.ds-progress \{[^}]*justify-self: stretch;/);
  });
});
