// Runs in the page (both sides). Returns the layout skeleton: boxes in document coordinates, by kind.
(() => {
  const KINDS = {
    head: 'h1,h2,h3,h4,h5,h6,[role=heading]',
    table: 'table,[role=table],[role=grid],[role=treegrid]',
    row: 'tr,[role=row],li',
    control:
      'button,input,select,textarea,[role=tab],[role=button],[role=switch],[role=checkbox],[role=combobox]',
    graphic: 'svg,canvas,img,progress,meter,[role=progressbar],[role=img]',
    land: 'header,nav,aside,footer,main,section,[role=region],[role=tablist],[role=toolbar]',
  };
  const sx = window.scrollX;
  const sy = window.scrollY;
  const items = [];
  const shown = (el) => {
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
  };
  const push = (k, r) => {
    if (r.width < 2 || r.height < 2) return;
    items.push({
      k,
      x: Math.round(r.left + sx),
      y: Math.round(r.top + sy),
      w: Math.round(r.width),
      h: Math.round(r.height),
    });
  };
  for (const [k, sel] of Object.entries(KINDS))
    for (const el of document.querySelectorAll(sel)) {
      if (!shown(el)) continue;
      const r = el.getBoundingClientRect();
      if (k === 'graphic' && (r.width < 10 || r.height < 10)) continue;
      push(k, r);
    }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue || !n.nodeValue.trim()) continue;
    const p = n.parentElement;
    if (!p || !shown(p) || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(p.tagName)) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) push('text', r);
  }
  // The regions the pixel test leaves out (exempt.json, U.md rule 4): a box whose centre is inside one is not scored.
  const exempt = [];
  for (const e of window.__RADAR_EXEMPT__ || [])
    for (const el of document.querySelectorAll(e.sel)) {
      const r = el.getBoundingClientRect();
      exempt.push({ name: e.name, x: r.left + sx, y: r.top + sy, w: r.width, h: r.height });
    }
  const inside = (b) =>
    exempt.some((e) => {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      return cx >= e.x && cx <= e.x + e.w && cy >= e.y && cy <= e.y + e.h;
    });
  const kept = items.filter((b) => !inside(b));
  const de = document.documentElement;
  return {
    exempt,
    w: de.clientWidth,
    h: Math.max(de.scrollHeight, document.body.scrollHeight),
    items: kept,
  };
})()
