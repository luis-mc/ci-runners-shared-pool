// CRSP511: the Bulletin setup page bodies place the console's own parts in the prototype's arrangement.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BulletinRepositories } from './index';

const css = readFileSync(join(import.meta.dirname, 'setup.css'), 'utf8');

describe('Bulletin setup CSS', () => {
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(3);
    for (const sel of rules)
      for (const part of sel.split(/,(?![^()]*\))/))
        expect(part.trim(), part).toMatch(/layout-bulletin/);
  });
  it('sets the views and the project chips of Suggestions in one row of square boxes', () => {
    expect(css).toMatch(/:has\(> \.ds-segmented\):has\(> \.ds-chips\)/);
    expect(css).toMatch(/\.ds-chip\s*\{[^}]*border-radius: 0/);
  });
  it('has no raw colour and no pixel font size', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*\d+px/);
  });
});

const data = { repositories: [], carriedBy: {}, runnersKnown: true };
const place = (over: Partial<Record<string, string>> = {}) =>
  renderToStaticMarkup(
    <BulletinRepositories
      title="Pool setup"
      lead=""
      data={data}
      slots={{
        health: <i id="health" />,
        listNotes: <i id="notes" />,
        needsYou: <i id="needs" />,
        using: <i id="using" />,
        notUsing: <i id="not" />,
        actionBar: <i id="bar" />,
        githubApp: <i id="app" />,
        runsOnPr: <i id="switch" />,
        more: <i id="more" />,
      }}
    >
      <b id="own" />
    </BulletinRepositories>,
  ) + (over.x ?? '');

describe('BulletinRepositories', () => {
  it('places the tiles, the notes, the three groups, the bar, the App beside the switch, in the prototype order', () => {
    const html = place();
    const order = [
      'health',
      'notes',
      'needs',
      'using',
      'not',
      'bar',
      'app',
      'switch',
      'more',
    ].map((id) => html.indexOf(`id="${id}"`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).not.toContain('id="own"');
    expect(html).toContain('data-tone="yellow"');
  });
  it('shows the console page while the list has not arrived', () => {
    const html = renderToStaticMarkup(
      <BulletinRepositories title="Pool setup" lead="" data={undefined} slots={{}}>
        <b id="own" />
      </BulletinRepositories>,
    );
    expect(html).toContain('id="own"');
  });
});
