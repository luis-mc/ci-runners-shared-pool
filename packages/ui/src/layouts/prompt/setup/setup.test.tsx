// LOOK104: the Prompt Pool setup template places the console's own slots in the prototype's order, and only Prompt
// opts in (every other layout keeps the screen exactly as before).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../../registry';
import { PromptRepositories } from './index';

const data = { repositories: [], carriedBy: {}, runnersKnown: true };

describe('Prompt Pool setup', () => {
  it('places the slots in order, with the bar under the groups', () => {
    const html = renderToStaticMarkup(
      <PromptRepositories
        title="Setup"
        lead=""
        data={data}
        slots={{
          health: <i data-s="health" />,
          needsYou: <i data-s="needs" />,
          using: <i data-s="using" />,
          notUsing: <i data-s="not" />,
          actionBar: <i data-s="bar" />,
          githubApp: <i data-s="app" />,
          more: <i data-s="more" />,
        }}
      >
        <i data-s="plain" />
      </PromptRepositories>,
    );
    expect([...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1])).toEqual([
      'health',
      'needs',
      'using',
      'not',
      'bar',
      'app',
      'more',
    ]);
    expect(html).toContain('data-screen="repositories"');
  });
  it('shows the console page while the list has not arrived', () => {
    const html = renderToStaticMarkup(
      <PromptRepositories title="Setup" lead="" data={undefined} slots={{}}>
        <i data-s="plain" />
      </PromptRepositories>,
    );
    expect(html).toBe('<i data-s="plain"></i>');
  });
  it('is the only layout of the five untouched ones that opts in', () => {
    for (const slug of ['classic', 'current', 'gates', 'pixel', 'sheet'])
      expect(LAYOUTS.find((l) => l.slug === slug)?.screens?.repositories).not.toBe(
        PromptRepositories,
      );
    expect(LAYOUTS.find((l) => l.slug === 'prompt')?.screens?.repositories).toBeDefined();
  });
});
