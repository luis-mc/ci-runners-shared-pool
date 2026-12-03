// LOOK92: the Frames setup page bodies place the console's own parts; the CSS stays under the layout root class.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CLASSIC_SCREEN_TEMPLATES } from '../screens';
import { ClassicAddMachine, ClassicRepositories } from './index';

const css = readFileSync(join(import.meta.dirname, 'setup.css'), 'utf8');

describe('Classic setup CSS', () => {
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(1);
    for (const sel of rules)
      for (const part of sel.split(/,(?![^()]*\))/))
        expect(part.trim(), part).toMatch(/layout-classic/);
  });
  it('has no raw colour and no pixel font size', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*\d+px/);
  });
});

describe('Classic Add a machine', () => {
  it('places the way back, the Setup sections, then the wizard', () => {
    const html = renderToStaticMarkup(
      <ClassicAddMachine
        title="Add a machine"
        lead=""
        data={undefined}
        slots={{
          crumbs: <i id="crumbs" />,
          tabs: <i id="tabs" />,
          wizard: <i id="wizard" />,
        }}
      >
        <i id="own" />
      </ClassicAddMachine>,
    );
    expect(html.indexOf('id="crumbs"')).toBeLessThan(html.indexOf('id="tabs"'));
    expect(html.indexOf('id="tabs"')).toBeLessThan(html.indexOf('id="wizard"'));
    expect(html).not.toContain('id="own"');
  });
  it('is the only arrangement Classic names for the route', () => {
    expect(CLASSIC_SCREEN_TEMPLATES.addMachine).toBe(ClassicAddMachine);
  });
});

describe('Classic Pool setup', () => {
  const data = { repositories: [], carriedBy: {}, runnersKnown: true };
  const slots = {
    health: <i id="health" />,
    needsYou: <i id="needs" />,
    using: <i id="using" />,
    notUsing: <i id="not" />,
    actionBar: <i id="bar" />,
    githubApp: <i id="app" />,
    runsOnPr: <i id="switch" />,
    more: <i id="more" />,
  };
  it('places the boards in the prototype order and keeps what the console shows below', () => {
    const html = renderToStaticMarkup(
      <ClassicRepositories title="Pool setup" lead="" data={data} slots={slots}>
        <i id="own" />
      </ClassicRepositories>,
    );
    const at = (id: string) => html.indexOf(`id="${id}"`);
    const order = ['health', 'needs', 'using', 'not', 'bar', 'app', 'switch', 'more'];
    for (let i = 1; i < order.length; i++)
      expect(at(order[i]!)).toBeGreaterThan(at(order[i - 1]!));
    expect(html).not.toContain('id="own"');
  });
  it('shows the console page while the list has not arrived', () => {
    const html = renderToStaticMarkup(
      <ClassicRepositories title="Pool setup" lead="" data={undefined} slots={slots}>
        <i id="own" />
      </ClassicRepositories>,
    );
    expect(html).toContain('id="own"');
    expect(html).not.toContain('id="using"');
  });
});
