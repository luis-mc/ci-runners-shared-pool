// LOOK101: the Prompt Pool body: the stylesheet stays under the layout root, the four counts are one block, and the
// console's own page shows while the data is not there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { PoolTemplateProps } from '../../registry';
import { promptSegments } from '../Frame';
import { PromptPool } from './PromptPool';

const css = readFileSync(join(import.meta.dirname, 'pool.css'), 'utf8');

describe('pool.css', () => {
  it('puts every rule under the layout root class and sets no raw colour', () => {
    const rules = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((r) => r.split('{')[0]?.trim() ?? '')
      .filter((sel) => sel !== '' && !sel.startsWith('@'));
    const bad = rules
      .flatMap((sel) => sel.replace(/\([^)]*\)/g, '()').split(','))
      .map((x) => x.trim())
      .filter((x) => x !== '' && !x.startsWith('.layout-prompt'));
    expect(bad).toEqual([]);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

const draw = (data: PoolTemplateProps['data']) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <PromptPool
        title="Pool"
        lead="What runs."
        data={data}
        slots={{
          tabs: <i data-s="tabs" />,
          tiles: <i data-s="tiles" />,
          outlet: <i data-s="outlet" />,
        }}
      >
        <p>the console page</p>
      </PromptPool>
    </MemoryRouter>,
  );

describe('PromptPool', () => {
  it('shows the console page while its data is not there', () => {
    expect(draw(undefined)).toContain('the console page');
  });
  it('draws the counts as one block, then the open tab', () => {
    const html = draw({
      tab: 'overview',
      counts: { running: 8, starting: 1, queued: 11, noRunner: 5 },
    });
    expect(html).toContain('<span>The pool</span>');
    expect((html.match(/class="pov-tile"/g) ?? []).length).toBe(4);
    expect(html.indexOf('The pool')).toBeLessThan(html.indexOf('data-s="outlet"'));
    expect(html).not.toContain('data-s="tiles"');
  });
  it('keeps the console tiles on a tab that has no counts data', () => {
    expect(draw({ tab: 'jobs' })).toContain('data-s="tiles"');
  });
  it('reads the segments of the place from the address when no place is given', () => {
    expect(promptSegments('/pool')).toEqual(['crsp', 'pool']);
  });
});
