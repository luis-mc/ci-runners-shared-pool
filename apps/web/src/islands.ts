// The site's script (website R6.1, R6.2): the pages are written as finished HTML at build time, and this makes their
// controls work: theme switch, phone menu, Copy buttons, system pickers, tabs and the install wizard. It reads the page
// (data attributes the build wrote) and changes attributes; it never draws markup, so the page looks the same with or
// without it. Every page is complete without it.
import { applyThemeChoice, savedThemeChoice } from '@crsp/ui';

type Os = 'windows' | 'macos' | 'linux';

const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = document): T[] => [
  ...root.querySelectorAll<T>(sel),
];
const show = (el: Element, on: boolean): void => {
  el.toggleAttribute('data-off', !on);
};

const store = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // The choice still applies for this visit.
    }
  },
};

// ---- Theme: one select and one mode button per header, both following the saved choice ----
const MODE_STORE = 'crsp.site.mode';

function syncMode(): void {
  const mode =
    document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const other = mode === 'dark' ? 'light' : 'dark';
  for (const b of $$('[data-mode-button]')) {
    const label =
      (other === 'dark' ? b.dataset['labelDark'] : b.dataset['labelLight']) ?? '';
    b.textContent = label;
    b.setAttribute('aria-label', `${b.dataset['aria'] ?? ''}: ${label}`);
  }
}

function startTheme(): void {
  const choice = savedThemeChoice();
  for (const s of $$<HTMLSelectElement>('[data-theme-select]')) s.value = choice;
  syncMode();
}

// ---- Copy: the text is in `data-copy`; the label says "Copied" for two seconds ----
const timers = new WeakMap<HTMLElement, number>();

function copy(button: HTMLElement): void {
  void navigator.clipboard
    ?.writeText(button.dataset['copy'] ?? '')
    .catch(() => undefined);
  const word = button.querySelector('span');
  button.setAttribute('data-done', '');
  if (word) word.textContent = button.dataset['copied'] ?? '';
  window.clearTimeout(timers.get(button));
  timers.set(
    button,
    window.setTimeout(() => {
      button.removeAttribute('data-done');
      if (word) word.textContent = button.dataset['copyLabel'] ?? '';
    }, 2000),
  );
}

// ---- System: one choice for the whole page, kept in this browser ----
const OS_STORE = 'crsp.site.os';
let os: Os = 'windows';

function detectOs(): Os {
  const saved = store.get(OS_STORE);
  if (saved === 'linux' || saved === 'macos' || saved === 'windows') return saved;
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return 'windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
  return 'linux';
}

function applyOs(): void {
  for (const b of $$('.kit-syspick [data-os]'))
    b.setAttribute('aria-pressed', String(b.dataset['os'] === os));
  for (const cmd of $$('[data-cmd]')) {
    const panels = $$('.kit-cmd__panel', cmd);
    // Two commands may share a system (a .deb and an .rpm): the pressed tab wins, else the visitor's system.
    let at = panels.findIndex(
      (p) => p.dataset['label'] === cmd.dataset['picked'] && p.dataset['os'] === os,
    );
    if (at < 0) at = panels.findIndex((p) => p.dataset['os'] === os);
    if (at < 0) at = 0;
    panels.forEach((p, i) => show(p, i === at));
    $$('[role="tab"]', cmd).forEach((t, i) => {
      t.setAttribute('aria-selected', String(i === at));
      t.tabIndex = i === at ? 0 : -1;
    });
  }
  for (const el of $$('[data-os-only]')) show(el, el.dataset['osOnly'] === os);
  for (const tr of $$('tr[data-os]'))
    tr.toggleAttribute('data-mine', tr.dataset['os'] === os);
}

function setOs(next: Os): void {
  os = next;
  store.set(OS_STORE, next);
  applyOs();
}

// ---- Menus: the phone menu in the header and the docs list ----
function setMenu(open: boolean): void {
  const b = document.querySelector<HTMLElement>('[data-menu-button]');
  if (!b) return;
  b.setAttribute('aria-expanded', String(open));
  document
    .getElementById(b.getAttribute('aria-controls') ?? '')
    ?.toggleAttribute('data-open', open);
  const glyph = b.querySelector('[data-glyph]');
  const word = b.querySelector('[data-word]');
  if (glyph) glyph.textContent = open ? '×' : '≡';
  if (word)
    word.textContent = (open ? b.dataset['labelOpen'] : b.dataset['labelClosed']) ?? '';
}

function setSide(open: boolean): void {
  const b = document.querySelector<HTMLElement>('[data-side-toggle]');
  if (!b) return;
  b.setAttribute('aria-expanded', String(open));
  document
    .getElementById(b.getAttribute('aria-controls') ?? '')
    ?.toggleAttribute('data-open', open);
  const glyph = b.querySelector('[data-glyph]');
  if (glyph) glyph.textContent = open ? '−' : '+';
}

const isOpen = (sel: string): boolean =>
  document.querySelector(sel)?.getAttribute('aria-expanded') === 'true';

// ---- The install wizard: a way (installer or terminal) and one step at a time ----
function applyWizard(sec: HTMLElement): void {
  const way = sec.dataset['way'] ?? 'app';
  const at = Number(sec.dataset['at'] ?? 0);
  for (const b of $$('.c06-ways [data-way]', sec))
    b.setAttribute('aria-pressed', String(b.dataset['way'] === way));
  for (const el of $$('[data-only-way]', sec)) show(el, el.dataset['onlyWay'] === way);
  $$('[role="tab"]', sec).forEach((t, i) => {
    t.setAttribute('aria-selected', String(i === at));
    t.tabIndex = i === at ? 0 : -1;
    t.toggleAttribute('data-done', i < at);
    t.setAttribute('aria-controls', `c06-wiz-panel-${way}-${i}`);
  });
  for (const p of $$('.c06-wiz__panel', sec))
    show(p, p.dataset['way'] === way && Number(p.dataset['step']) === at);
}

// ---- Tabs of the home page explorer ----
function applyTabs(list: HTMLElement, at: number): void {
  const panels = $$('[role="tabpanel"]', list.parentElement ?? list);
  $$('[role="tab"]', list).forEach((t, i) => {
    t.setAttribute('aria-selected', String(i === at));
    t.tabIndex = i === at ? 0 : -1;
  });
  panels.forEach((p, i) => show(p, i === at));
}

// ---- Docs: the section being read is marked in the list ----
function startSpy(): void {
  const links = $$<HTMLAnchorElement>('.c06-side__sub a[href^="#"]');
  const ids = links.map((a) => a.getAttribute('href')!.slice(1));
  if (!ids.length) return;
  let raf = 0;
  const read = (): void => {
    raf = 0;
    let cur = ids[0]!;
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= 140) cur = id;
    }
    links.forEach((a, i) => {
      if (ids[i] === cur) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  };
  const on = (): void => {
    if (!raf) raf = window.requestAnimationFrame(read);
  };
  read();
  window.addEventListener('scroll', on, { passive: true });
  window.addEventListener('resize', on);
}

// ---- Events: one listener each, for the whole page ----
document.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLElement>('button, a');
  if (!t) return;
  if (t.closest('.c06-top__nav') && t.tagName === 'A') setMenu(false);
  if (t.tagName !== 'BUTTON') return;
  const cmd = t.closest<HTMLElement>('[data-cmd]');
  const wiz = t.closest<HTMLElement>('[data-wizard]');
  const tabs = t.closest<HTMLElement>('[data-tabs]');
  if (t.dataset['copy'] !== undefined) copy(t);
  else if (t.matches('.kit-syspick [data-os]')) setOs(t.dataset['os'] as Os);
  else if (cmd && t.getAttribute('role') === 'tab') {
    cmd.dataset['picked'] = t.dataset['label'] ?? '';
    setOs(t.dataset['os'] as Os);
  } else if (t.matches('[data-mode-button]')) {
    const next =
      document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    store.set(MODE_STORE, next);
    syncMode();
  } else if (t.matches('[data-menu-button]')) setMenu(!isOpen('[data-menu-button]'));
  else if (t.matches('[data-side-toggle]')) setSide(!isOpen('[data-side-toggle]'));
  else if (wiz && t.matches('.c06-ways [data-way]')) {
    wiz.dataset['way'] = t.dataset['way'] ?? 'app';
    applyWizard(wiz);
  } else if (wiz && t.getAttribute('role') === 'tab') {
    wiz.dataset['at'] = String($$('[role="tab"]', wiz).indexOf(t));
    applyWizard(wiz);
  } else if (tabs && t.getAttribute('role') === 'tab') {
    applyTabs(tabs, $$('[role="tab"]', tabs).indexOf(t));
  }
});

document.addEventListener('change', (e) => {
  const s = e.target as HTMLSelectElement;
  if (!s.matches('[data-theme-select]')) return;
  applyThemeChoice(s.value);
  for (const o of $$<HTMLSelectElement>('[data-theme-select]')) o.value = s.value;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (isOpen('[data-menu-button]')) {
      setMenu(false);
      document.querySelector<HTMLElement>('[data-menu-button]')?.focus();
    }
    if (isOpen('[data-side-toggle]')) setSide(false);
    return;
  }
  const t = e.target as HTMLElement;
  if (t.getAttribute?.('role') !== 'tab') return;
  const list = t.closest<HTMLElement>('[role="tablist"]');
  if (!list) return;
  const all = $$('[role="tab"]', list);
  const i = all.indexOf(t);
  const edges = list.hasAttribute('data-tabs');
  let to = -1;
  if (e.key === 'ArrowRight') to = (i + 1) % all.length;
  else if (e.key === 'ArrowLeft') to = (i - 1 + all.length) % all.length;
  else if (edges && e.key === 'Home') to = 0;
  else if (edges && e.key === 'End') to = all.length - 1;
  if (to < 0) return;
  e.preventDefault();
  all[to]!.click();
  all[to]!.focus();
});

os = detectOs();
applyOs();
startTheme();
startSpy();
