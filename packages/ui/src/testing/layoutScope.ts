// D476 (strict replacement): the scope check of a layout's CSS. A selector is one of exactly two shapes and nothing else:
//   frame  `.layout-<x>` (also written on the root as `:root.layout-<x>` or `html.layout-<x>`), the layout's own class;
//   view   `:root[data-layout='<x>']`, or `:root .<class>` / `:root <tag>.<class>` / `:root [data-...]` (D458: a picture
//          view is keyed on the root and draws in every layout).
// D793 (LOOK450): a reduced-motion rule is the same selector behind `:root[data-motion='off'] `.
// Test helper only; no CSS and no word.
export function layoutScope(layout: string): RegExp {
  return new RegExp(
    String.raw`^(?::root\[data-motion='off'\] )?(?:(?:html|:root)?\.layout-${layout}(?![\w-])|:root(?:\[data-motion='off'\])?\[data-layout='${layout}'\]|:root(?:\[data-motion='off'\])? (?:[a-z]+)?\.[\w-]+|:root(?:\[data-motion='off'\])? \[data-[\w-]+)`,
  );
}

// Splits a selector list on its top-level commas (a comma inside :is( ) or [ ] does not start a new selector).
export function topLevelParts(selector: string): string[] {
  const out: string[] = [];
  let cur = '';
  let depth = 0;
  for (const ch of selector) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  return [...out, cur.trim()].filter((p) => p !== '');
}
