// The look of the console (CRSP469, web-console 4.9; design system tokens.md, Stored choices). The record lives on
// the server (`/api/v1/me/preferences`: layout, theme, mode, textSize, graphs); this module is the one place the
// console reads and writes it. The resolved look is mirrored in one localStorage key so `public/theme-init.js`
// can paint it before anything loads; a browser with nothing mirrored paints the defaults.
import {
  TEXT_SIZE_DEFAULT,
  TEXT_SIZE_STEPS,
  TERMINAL_PALETTE_CHOICES,
  applyLookRoot,
  resolveLook,
  themeChoiceOf,
  isTerminalChoice,
  terminalChoicePalette,
  type Look,
  type LookRecord,
} from '@crsp/ui';
import { useSyncExternalStore } from 'react';
import type { ApiClient } from '@crsp/contract';
import { errorText, unwrap, type Schemas } from '../api/api';

/** The one mirror key. `public/theme-init.js` reads the same name. */
export const LOOK_STORAGE = 'crsp.look';

/** The keys before CRSP469: read once, sent to the server, removed. */
export const OLD_LOOK_KEYS = [
  'crsp.theme-name',
  'crsp.theme-palette',
  'crsp.theme-mode',
  'crsp.theme-graphs',
  'crsp.theme-last',
  'crsp.text-size',
] as const;

type Preferences = Schemas['Preferences'];

/** What a change may carry; a field left out keeps its value (the server merges). */
export interface LookPatch {
  layout?: string;
  theme?: string;
  mode?: 'system' | 'dark' | 'light';
  textSize?: number;
  graphs?: 'blocks' | 'dots';
}

/** The record a look is saved as in the mirror and on the server. */
function recordOf(look: Look): LookRecord & Preferences {
  return {
    layout: look.layout.slug,
    theme: look.themeId,
    mode: look.mode,
    textSize: look.textSize,
    graphs: look.graphs,
  };
}

/** The mirrored look of this browser, or null when none is kept or it cannot be read. */
export function readMirror(): Look | null {
  try {
    const raw = window.localStorage.getItem(LOOK_STORAGE);
    if (!raw) return null;
    const rec: unknown = JSON.parse(raw);
    if (typeof rec !== 'object' || rec === null) return null;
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

/** Puts a look on the page root and mirrors it for the next first paint. */
export function applyLook(look: Look): void {
  const root = document.documentElement;
  applyLookRoot(look, root);
  const id = look.themeId;
  if (isTerminalChoice(id)) {
    root.setAttribute('data-theme-name', 'terminal');
    const pal = terminalChoicePalette(id);
    if (pal === 'green') root.removeAttribute('data-pal');
    else root.setAttribute('data-pal', pal);
  } else {
    root.setAttribute('data-theme-name', id);
    root.removeAttribute('data-pal');
  }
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
 * Shows the mirrored look before the server answers. A browser with no mirror yet shows what its old keys stand for
 * (the first paint did the same), else the defaults.
 */
export function showMirroredLook(): void {
  const mirrored = readMirror();
  if (mirrored) return show(mirrored);
  const old = oldKeysPatch();
  show(resolveLook(Object.keys(old).length > 0 ? { ...old } : undefined));
}

/** The patch the old keys stand for; empty when none of them is kept. */
export function oldKeysPatch(): LookPatch {
  const patch: LookPatch = {};
  try {
    const get = (k: string) => window.localStorage.getItem(k);
    const name = get('crsp.theme-name');
    const palette = get('crsp.theme-palette');
    if (name !== null || palette !== null) {
      const pal = TERMINAL_PALETTE_CHOICES.some((p) => p.id === palette)
        ? (palette as string)
        : 'dracula';
      patch.theme = themeChoiceOf(name ?? 'terminal', pal);
    }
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
 * Loads the user's record once signed in and shows it. A browser that still holds the old keys sends what they
 * stand for first, then removes them (only after the server took them). A failed load keeps the mirrored look.
 */
export async function loadLook(client: ApiClient, live: () => boolean): Promise<void> {
  try {
    let record: LookRecord = await unwrap(client.GET('/api/v1/me/preferences'));
    if (hasOldKeys()) {
      const patch = oldKeysPatch();
      if (Object.keys(patch).length > 0)
        record = await unwrap(client.PUT('/api/v1/me/preferences', { body: patch }));
      removeOldKeys();
    }
    if (live()) show(resolveLook(recordOfReply(record)));
  } catch {
    // The mirrored look stays on screen.
  }
}

/**
 * Changes the look at once: the screen and the mirror first, then the server. A failed save keeps the screen value
 * and keeps the reason for the failure notice (`useLookSaveError`); it returns false.
 */
export async function saveLook(client: ApiClient, patch: LookPatch): Promise<boolean> {
  const next = resolveLook({
    layout: patch.layout ?? current.layout.slug,
    theme: patch.theme ?? current.themeId,
    mode: patch.mode ?? current.mode,
    textSize: patch.textSize ?? current.textSize,
    graphs: patch.graphs ?? current.graphs,
  });
  saveError = undefined;
  show(next);
  try {
    await unwrap(client.PUT('/api/v1/me/preferences', { body: patch }));
    return true;
  } catch (e) {
    saveError = errorText(e);
    emit();
    return false;
  }
}

/** Clears the failure notice. */
export function dismissLookSaveError(): void {
  saveError = undefined;
  emit();
}
