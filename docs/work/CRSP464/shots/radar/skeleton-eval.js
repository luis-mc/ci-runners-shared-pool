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
  const de = document.documentElement;
  return {
    w: de.clientWidth,
    h: Math.max(de.scrollHeight, document.body.scrollHeight),
    items,
  };
})()
