// The look of the console (CRSP469, web-console 4.9; design system tokens.md, Stored choices). The record lives on
// the server (`/api/v1/me/preferences`: layout, theme, mode, textSize, graphs, crt); this module is the one place the
// console reads and writes it. The resolved look is mirrored in one localStorage key so `public/theme-init.js`
// can paint it before anything loads; a browser with nothing mirrored paints the defaults. The mirror carries
// `v: 2` (LOOK265, D461): a mirror without it is a look saved before Themes as CSS, which reset once on update, so it
// is dropped and never sent to the server.
import {
  TEXT_SIZE_DEFAULT,
  TEXT_SIZE_STEPS,
  applyLookRoot,
  layoutOf,
  resolveLook,
  type Look,
  type LookRecord,
} from '@crsp/ui';
import { useSyncExternalStore } from 'react';
import type { ApiClient } from '@crsp/contract';
import { errorText, unwrap, type Schemas } from '../api/api';

/** The one mirror key. `public/theme-init.js` reads the same name. */
export const LOOK_STORAGE = 'crsp.look';

/** The keys before CRSP469: removed once and not sent to the server (D461 resets every look saved before the port). */
export const OLD_LOOK_KEYS = [
  'crsp.theme-name',
  'crsp.theme-palette',
  'crsp.theme-mode',
  'crsp.theme-graphs',
  'crsp.theme-last',
  'crsp.text-size',
] as const;

type Preferences = Schemas['Preferences'];

/** The version of the mirror record. `public/theme-init.js` reads a mirror only when it holds this number. */
export const LOOK_MIRROR_VERSION = 2;

/** What a change may carry; a field left out keeps its value (the server merges). */
export interface LookPatch {
  layout?: string;
  theme?: string;
  mode?: 'system' | 'dark' | 'light';
  textSize?: number;
  graphs?: 'blocks' | 'dots';
  /** LOOK359: the CRT layer, `off`, `subtle` or `full`. LOOK361 adds its control in Look settings. */
  crt?: 'off' | 'subtle' | 'full';
}

/** The record a look is saved as in the mirror and on the server. */
function recordOf(look: Look): LookRecord & Preferences & { v: number } {
  return {
    v: LOOK_MIRROR_VERSION,
    layout: look.layout.slug,
    theme: look.themeId,
    mode: look.mode,
    textSize: look.textSize,
    graphs: look.graphs,
    crt: look.crt,
  };
}

/** The mirrored look of this browser, or null when none is kept, it is not version 2 or it cannot be read. */
export function readMirror(): Look | null {
  try {
    const raw = window.localStorage.getItem(LOOK_STORAGE);
    if (!raw) return null;
    const rec: unknown = JSON.parse(raw);
    if (typeof rec !== 'object' || rec === null) return null;
    if ((rec as { v?: unknown }).v !== LOOK_MIRROR_VERSION) return null;
    return resolveLook(rec);
  } catch {
    return null;
  }
}

function writeMirror(look: Look): void {
  try {
    window.localStorage.setItem(LOOK_STORAGE, JSON.stringify(recordOf(look)));
  } catch {
    // Storage may be blocked; the look still applies for this visit.
  }
}

let watchingName = false;
/**
 * The scheme is painted through `data-theme-id` (UX-120). A colour theme named on the root by hand (`data-theme-name`,
 * the old pair, still readable) brings its id with it, so the root never carries the id of one scheme and the name of
 * another. Terminal keeps its id: its palette and the layout palettes live in `data-theme-id` and `data-pal`.
 */
function keepIdWithName(root: HTMLElement): void {
  if (watchingName || typeof MutationObserver === 'undefined') return;
  watchingName = true;
  new MutationObserver(() => {
    const name = root.getAttribute('data-theme-name');
    if (name && name !== 'terminal' && root.getAttribute('data-theme-id') !== name)
      root.setAttribute('data-theme-id', name);
  }).observe(root, { attributes: true, attributeFilter: ['data-theme-name'] });
}

/** Puts a look on the page root and mirrors it for the next first paint. */
export function applyLook(look: Look): void {
  const root = document.documentElement;
  applyLookRoot(look, root);
  keepIdWithName(root);
  if (look.textSize === TEXT_SIZE_DEFAULT) root.removeAttribute('data-text-size');
  else root.setAttribute('data-text-size', String(look.textSize));
  writeMirror(look);
}

// The look on screen, shared by the applier and the Settings screen.
let current: Look = readMirror() ?? resolveLook();
let saveError: string | undefined;
const listeners = new Set<() => void>();
function emit(): void {
  for (const l of listeners) l();
}
function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The order of the saves (LOOK286): each change waits for the one before it, so the server takes them in the order the
 * user made them and a later pick never loses to an earlier save. `picks` counts the changes made on this page and
 * `saving` the saves not yet answered; `loadLook` reads both so a reply that started before a pick never shows over it.
 */
let queue: Promise<unknown> = Promise.resolve();
let picks = 0;
let saving = 0;

function show(look: Look): void {
  current = look;
  applyLook(look);
  emit();
}

/** The look on screen. */
export function useLook(): Look {
  return useSyncExternalStore(subscribe, () => current);
}

/** The text of the last failed save, or undefined once a save worked. */
export function useLookSaveError(): string | undefined {
  return useSyncExternalStore(subscribe, () => saveError);
}

/**
 * Shows the mirrored (version 2) look before the server answers. A browser with none shows the defaults (Terminal,
 * default colours) and what its old keys stand for in mode, graphs and text size: the reset covers layout and scheme
 * only (D461, D473).
 */
export function showMirroredLook(): void {
  const mirrored = readMirror();
  if (mirrored) return show(mirrored);
  const old = oldKeysPatch();
  show(resolveLook(Object.keys(old).length > 0 ? { ...old } : undefined));
}

/** The patch the old keys stand for in mode, graphs and text size; the old layout and scheme are reset (D461, D473). */
export function oldKeysPatch(): LookPatch {
  const patch: LookPatch = {};
  try {
    const get = (k: string) => window.localStorage.getItem(k);
    const mode = get('crsp.theme-mode');
    if (mode === 'system' || mode === 'dark' || mode === 'light') patch.mode = mode;
    const graphs = get('crsp.theme-graphs');
    if (graphs === 'dotted') patch.graphs = 'dots';
    else if (graphs === 'blocks') patch.graphs = 'blocks';
    const size = Number(get('crsp.text-size'));
    if ((TEXT_SIZE_STEPS as readonly number[]).includes(size)) patch.textSize = size;
  } catch {
    // Storage is blocked: nothing to move.
  }
  return patch;
}

function removeOldKeys(): void {
  try {
    for (const k of OLD_LOOK_KEYS) window.localStorage.removeItem(k);
  } catch {
    // Storage is blocked.
  }
}

function hasOldKeys(): boolean {
  try {
    return OLD_LOOK_KEYS.some((k) => window.localStorage.getItem(k) !== null);
  } catch {
    return false;
  }
}

/** A reply from before CRSP468 carried the mode as `theme` and nothing else; it is still read as the mode. */
export function recordOfReply(reply: LookRecord): LookRecord {
  const t = reply.theme;
  if (reply.mode === undefined && (t === 'system' || t === 'dark' || t === 'light'))
    return { mode: t };
  return reply;
}

/**
 * Loads the user's record once signed in and shows it. A browser that still holds the old keys (before CRSP469) sends
 * their mode, graphs and text size first, then removes them (only after the server took them); the old layout and
 * scheme are reset once and never sent (D461, D473). A failed load keeps the mirrored look.
 */
export async function loadLook(client: ApiClient, live: () => boolean): Promise<void> {
  // The stale-fetch guard (LOOK286): a pick made after the request left, or a save still on its way, is newer than the reply.
  const seen = picks;
  try {
    let record: LookRecord = await unwrap(client.GET('/api/v1/me/preferences'));
    if (hasOldKeys()) {
      const patch = oldKeysPatch();
      if (Object.keys(patch).length > 0)
        record = await unwrap(client.PUT('/api/v1/me/preferences', { body: patch }));
      removeOldKeys();
    }
    if (live() && picks === seen && saving === 0)
      show(resolveLook(recordOfReply(record)));
  } catch {
    // The mirrored look stays on screen.
  }
}

/**
 * Changes the look at once: the screen and the mirror first, then the server, after every earlier save (LOOK286). A
 * layout picked without a scheme brings its own (`<slug>-default`), which is saved with it. A failed save keeps the
 * screen value and keeps the reason for the failure notice (`useLookSaveError`); it returns false.
 */
export async function saveLook(client: ApiClient, change: LookPatch): Promise<boolean> {
  // Picking a layout brings its own scheme and its own CRT; a scheme or CRT picked after it is kept (LOOK359). The server
  // drops the stored CRT on a layout pick, so only the screen needs the layout's default here.
  const patch: LookPatch =
    change.layout !== undefined && change.theme === undefined
      ? { ...change, theme: layoutOf(change.layout).theme }
      : change;
  const next = resolveLook({
    layout: patch.layout ?? current.layout.slug,
    theme: patch.theme ?? current.themeId,
    mode: patch.mode ?? current.mode,
    textSize: patch.textSize ?? current.textSize,
    graphs: patch.graphs ?? current.graphs,
    crt: patch.crt ?? (patch.layout === undefined ? current.crt : undefined),
  });
  saveError = undefined;
  picks += 1;
  saving += 1;
  show(next);
  const sent = queue.then(async () => {
    try {
      await unwrap(client.PUT('/api/v1/me/preferences', { body: patch }));
      return true;
    } catch (e) {
      saveError = errorText(e);
      emit();
      return false;
    } finally {
      saving -= 1;
    }
  });
  queue = sent;
  return sent;
}

/** Clears the failure notice. */
export function dismissLookSaveError(): void {
  saveError = undefined;
  emit();
}
