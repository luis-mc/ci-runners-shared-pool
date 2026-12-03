// LOOK98: the Gate Board setup page bodies place the console's own parts in the prototype's arrangement; the other
// layouts keep the page they had (they register no `repositories` template).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../../registry';
import { GATES_LAYOUT } from '../index';
import { GatesRepositories } from './index';

const css = readFileSync(join(import.meta.dirname, 'setup.css'), 'utf8');

describe('Gate Board setup CSS', () => {
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(3);
    for (const sel of rules)
      for (const part of sel.split(/,(?![^()]*\))/))
        expect(part.trim(), part).toMatch(/layout-gates/);
  });
  it('has no raw colour and no pixel font size', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*\d+px/);
  });
});

const slots = {
  health: <i id="health" />,
  needsYou: <i id="needs" />,
  using: <i id="using" />,
  notUsing: <i id="not" />,
  actionBar: <i id="bar" />,
  githubApp: <i id="app" />,
  runsOnPr: <i id="switch" />,
};
const data = { repositories: [], carriedBy: {}, runnersKnown: true };

describe('GatesRepositories', () => {
  it('places the tiles, the three groups, the bar, the App beside the switch', () => {
    const html = renderToStaticMarkup(
      <GatesRepositories title="Pool setup" lead="" data={data} slots={slots}>
        <b id="own" />
      </GatesRepositories>,
    );
    const at = ['health', 'needs', 'using', 'not', 'bar', 'app', 'switch'].map((id) =>
      html.indexOf(`id="${id}"`),
    );
    expect(at.every((n) => n >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html).not.toContain('id="own"');
  });
  it('leaves the page to the console while the list has not arrived', () => {
    const html = renderToStaticMarkup(
      <GatesRepositories title="Pool setup" lead="" data={undefined} slots={{}}>
        <b id="own" />
      </GatesRepositories>,
    );
    expect(html).toContain('id="own"');
  });
  it('is opt-in: Gate Board registers the template, Terminal and Classic keep their page', () => {
    expect(GATES_LAYOUT.screens?.repositories).toBe(GatesRepositories);
    // Each other layout that arranges the page has its own template, never Gate Board's.
    for (const l of LAYOUTS.filter((x) => x.slug !== 'gates'))
      expect(l.screens?.repositories).not.toBe(GatesRepositories);
  });
});
