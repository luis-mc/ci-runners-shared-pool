// LOOK128: turns the result files of a parity run into the side-by-side page and the difference list.
//   node scripts/design/parity/report.mjs [parity-out]
// Writes <out>/index.html (every pair, prototype left, console right, filters by status and area) and
// <out>/diff-list.md (the template of `diff-list.template.md` with one row per pair to fill in).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = resolve(process.argv[2] ?? 'parity-out');
const here = dirname(fileURLToPath(import.meta.url));
const results = readdirSync(join(out, 'results'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(out, 'results', f), 'utf8')))
  .sort((a, b) => a.scope.localeCompare(b.scope) || a.id.localeCompare(b.id));

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
const count = (status) => results.filter((r) => r.status === status).length;
const summary = `${results.length} pairs: ${count('ok')} compared, ${count('missing')} missing in the console, ${count('proto-failed')} prototype failed, ${count('console-failed')} console failed`;

const cell = (r, side) =>
  r[side]
    ? `<a href="${esc(r[side])}"><img loading="lazy" src="${esc(r[side])}" alt="${side} ${esc(r.id)}"></a>`
    : `<p class="none">${side === 'proto' ? 'No prototype image.' : r.status === 'missing' ? 'Missing: the console has no such page yet.' : 'No console image.'}</p>`;

const cards = results
  .map(
    (
      r,
    ) => `<section class="pair" data-status="${r.status}" data-area="${r.area}" data-scope="${r.scope}">
  <h2>${esc(r.id)} <span class="tag ${r.status}">${r.status}</span></h2>
  <p class="meta">${esc(r.scope)} · ${esc(r.layout)} · preset ${esc(r.preset)}${r.range ? ` · ${esc(r.range)}` : ''} · ${r.width} px · <code>${esc(r.protoUrl)}</code>${r.note ? ` · ${esc(r.note)}` : ''}</p>
  <div class="cols"><figure><figcaption>Prototype</figcaption>${cell(r, 'proto')}</figure><figure><figcaption>Console</figcaption>${cell(r, 'console')}</figure></div>
</section>`,
  )
  .join('\n');

writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Parity: prototype and console</title>
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#14181f;--mut:#566;--line:#cfd6df;--ok:#0a7a3d;--warn:#8a5a00;--bad:#b3261e}
@media (prefers-color-scheme:dark){:root{--bg:#10141a;--fg:#e8edf4;--mut:#9aa7b6;--line:#2c3541;--ok:#4cc38a;--warn:#e0b252;--bad:#ff8a80}}
body{margin:0;padding:16px;background:var(--bg);color:var(--fg);font:15px/1.45 system-ui,sans-serif}
h1{margin:0 0 4px}.sum{color:var(--mut);margin:0 0 12px}
nav{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}nav button{font:inherit;padding:4px 10px;border:1px solid var(--line);background:none;color:inherit;border-radius:6px;cursor:pointer}nav button[aria-pressed=true]{border-color:var(--fg)}
.pair{border-top:1px solid var(--line);padding:12px 0}.pair h2{font-size:16px;margin:0}.meta{color:var(--mut);margin:2px 0 8px;overflow-wrap:anywhere}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}figure{margin:0;min-width:0}figcaption{font-weight:600;margin-bottom:4px}
img{max-width:100%;height:auto;border:1px solid var(--line);display:block}.none{color:var(--mut);border:1px dashed var(--line);padding:16px;margin:0}
.tag{font-size:12px;border:1px solid currentColor;border-radius:4px;padding:0 6px;margin-left:6px}.ok{color:var(--ok)}.missing{color:var(--warn)}.proto-failed,.console-failed{color:var(--bad)}
@media (max-width:700px){.cols{grid-template-columns:1fr}}
</style></head><body><h1>Parity: prototype and console</h1><p class="sum">${esc(summary)}</p>
<nav aria-label="Filter by status">${[
    'all',
    'ok',
    'missing',
    'proto-failed',
    'console-failed',
  ]
    .map(
      (s) =>
        `<button type="button" data-f="${s}" aria-pressed="${s === 'all'}">${s}</button>`,
    )
    .join('')}</nav>
${cards}
<script>
for(const b of document.querySelectorAll('nav button'))b.addEventListener('click',()=>{for(const x of document.querySelectorAll('nav button'))x.setAttribute('aria-pressed',String(x===b));for(const p of document.querySelectorAll('.pair'))p.hidden=b.dataset.f!=='all'&&p.dataset.status!==b.dataset.f})
</script></body></html>
`,
);

const template = readFileSync(join(here, 'diff-list.template.md'), 'utf8');
const rows = results.map((r) => `| ${r.id} | ${r.status} | | | |`).join('\n');
writeFileSync(
  join(out, 'diff-list.md'),
  template.replace('{{SUMMARY}}', summary).replace('{{ROWS}}', rows),
);
console.log(summary);
