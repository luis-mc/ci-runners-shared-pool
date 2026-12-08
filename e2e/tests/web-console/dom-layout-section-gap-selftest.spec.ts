// CRSP742: self-test of the section-gap check (rule 9 of scripts/design/dom-layout.ts). Two panes are neighbours only
// when nothing visible stands between them: the summary of an open More section (component 136) sits between the
// last pane above it and the first pane inside it, so that pair is not measured; two panes that are true neighbours
// and too far apart are still reported.
import { expect, test } from '@playwright/test';
import { measureDomLayout } from '../../../scripts/design/dom-layout';

const page_ = (body: string) => `<!doctype html><html><head><style>
  :root { --ds-space-6: 32px; }
  body { margin: 0; font: 16px sans-serif; }
  main { padding: 16px; }
  .ds-pane { border: 1px solid #888; padding: 8px; margin: 0; }
  main > * + * { margin-top: var(--ds-space-6); }
  .ds-more > summary { padding: 12px 0; }
  .ds-more > .ds-disclosure__body { margin-top: 8px; }
</style></head><body><main>${body}</main></body></html>`;

const gaps = async (page: import('@playwright/test').Page, body: string) => {
  await page.setContent(page_(body));
  const found = await measureDomLayout(page, { sectionGapVar: '--ds-space-6' });
  return found.filter((p) => p.rule === 'section-gap');
};

test('a pane and the first pane inside an open More section are not measured across its summary', async ({
  page,
}) => {
  expect(
    await gaps(
      page,
      `<section class="ds-pane"><h2 class="ds-pane__title">Machine actions</h2></section>
       <details class="ds-more" open><summary>More</summary>
         <section class="ds-disclosure__body" aria-label="More">
           <section class="ds-pane"><h2 class="ds-pane__title">Facts</h2></section>
         </section>
       </details>`,
    ),
  ).toEqual([]);
});

test('two neighbour panes too far apart are still reported', async ({ page }) => {
  const found = await gaps(
    page,
    `<section class="ds-pane"><h2 class="ds-pane__title">One</h2></section>
     <section class="ds-pane" style="margin-top: 84px"><h2 class="ds-pane__title">Two</h2></section>`,
  );
  expect(found.length).toBeGreaterThan(0);
  expect(found[0]?.text).toContain('"One" and "Two" are 84 px apart');
});
