import { LAYOUTS } from '@crsp/ui';
import { createElement, Fragment } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, cleanup, configure, render } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, vi } from 'vitest';

// Files of one worker share one jsdom and one module graph (isolate: false), so
// every test must leave the world as it found it. The first load of this file
// records the objects a test may redefine; each test puts them back.
type Props = Record<PropertyKey, PropertyDescriptor>;
const MAKE: Record<string, () => object> = {
  window: () => window,
  document: () => document,
  navigator: () => Object.getPrototypeOf(navigator) as object,
  location: () => Object.getPrototypeOf(window.location) as object,
  storage: () => Storage.prototype,
  eventTarget: () => EventTarget.prototype,
  node: () => Node.prototype,
  element: () => Element.prototype,
  htmlElement: () => HTMLElement.prototype,
  svgElement: () => SVGElement.prototype,
  htmlInput: () => HTMLInputElement.prototype,
  htmlTextArea: () => HTMLTextAreaElement.prototype,
  htmlDialog: () => HTMLDialogElement.prototype,
};
// Only these window properties are put back: the rest of window is jsdom and vitest's own.
const WINDOW_KEYS = [
  'location',
  'matchMedia',
  'innerWidth',
  'innerHeight',
  'devicePixelRatio',
  'scrollTo',
  'open',
  'close',
  'confirm',
  'alert',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'ResizeObserver',
  'IntersectionObserver',
  'MutationObserver',
  'EventSource',
  'fetch',
  'Notification',
  'ClipboardEvent',
];
// Resolved once, before any test: a test may replace window.location or navigator by a plain object.
const TARGETS: Record<string, () => object> = (() => {
  const g = globalThis as { __crspTargets?: Record<string, object> };
  g.__crspTargets ??= Object.fromEntries(Object.keys(MAKE).map((n) => [n, MAKE[n]!()]));
  const t = g.__crspTargets;
  return Object.fromEntries(Object.keys(t).map((n) => [n, () => t[n]!]));
})();
const keysOf = (name: string, o: object): (string | symbol)[] =>
  name === 'window' ? WINDOW_KEYS : Reflect.ownKeys(o);
const snap = (name: string): Props => {
  const o = TARGETS[name]!();
  const out: Props = {};
  for (const k of keysOf(name, o)) {
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (d) out[k] = d;
  }
  return out;
};
const same = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
  !!a && !!b && a.value === b.value && a.get === b.get && a.set === b.set;

// vitest's jsdom environment puts window's properties on the global as accessors whose
// setter stores the new value, so a changed window property keeps the same descriptor:
// those are compared and put back by value.
const windowValues = (): Map<string, unknown> =>
  new Map(WINDOW_KEYS.map((k) => [k, (window as unknown as Record<string, unknown>)[k]]));

const w = globalThis as {
  __crspPristine?: { props: Record<string, Props>; win: Map<string, unknown> };
};
const pristine = (w.__crspPristine ??= {
  props: Object.fromEntries(Object.keys(TARGETS).map((n) => [n, snap(n)])),
  win: windowValues(),
});

function restoreWorld(): void {
  for (const [k, was] of pristine.win) {
    const win = window as unknown as Record<string, unknown>;
    const desc = pristine.props.window![k];
    try {
      // A test may have redefined the property itself: put the original accessor back first.
      const now = Object.getOwnPropertyDescriptor(window, k);
      if (desc && now && (now.get !== desc.get || now.set !== desc.set)) {
        Object.defineProperty(window, k, desc);
      }
      // Then the value: assigning window.location would navigate, so it is never assigned.
      if (k !== 'location' && win[k] !== was) win[k] = was;
    } catch {
      // A read-only property cannot have been replaced by a test.
    }
  }
  for (const name of Object.keys(TARGETS)) {
    if (name === 'window') continue;
    const o = TARGETS[name]!();
    const before = pristine.props[name]!;
    for (const k of new Set([...keysOf(name, o), ...Reflect.ownKeys(before)])) {
      const now = Object.getOwnPropertyDescriptor(o, k);
      const was = before[k];
      if (same(now, was)) continue;
      try {
        if (was) Object.defineProperty(o, k, was);
        else delete (o as Record<PropertyKey, unknown>)[k];
      } catch {
        // A property that cannot be redefined cannot have been redefined by a test.
      }
    }
  }
}

// Testing Library sets the React act flag in a beforeAll it registers once, when its
// module first loads; a shared module graph never registers it again for the next file.
// A layout other than Terminal is a chunk (packages/ui layouts/lazy.tsx): the first page drawn in it is drawn inside
// Terminal's frame, and when the chunk arrives React throws that page away and draws it again inside the layout's own
// frame (after its reveal throttle, about 300 ms). The elements a test took, and what it typed, are gone. A file ran in
// its own jsdom and module graph before, so this happened in every file's first test and never mid-test; a worker
// that shares its modules does it in whichever test draws a layout first. Each worker draws every layout once, before
// its first test, and waits for the swap, so no test sees it.
const layoutsReady = (): Promise<void> => {
  const g = globalThis as { __crspLayoutsReady?: Promise<void> };
  g.__crspLayoutsReady ??= (async () => {
    const lazy = LAYOUTS.filter((l) => l.slug !== 'current');
    const view = render(
      createElement(
        MemoryRouter,
        null,
        createElement(
          Fragment,
          null,
          lazy.map((l) =>
            createElement(l.Frame, {
              key: l.slug,
              header: null,
              menu: null,
              children: null,
            }),
          ),
        ),
      ),
    );
    await vi.dynamicImportSettled();
    await act(async () => {
      await new Promise((done) => setTimeout(done, 500));
    });
    view.unmount();
  })();
  return g.__crspLayoutsReady;
};

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await layoutsReady();
});

// A lazy screen whose import is still running when its file ends would fail after the
// module runner closes, and React would keep that failure for the next file's screen.
afterAll(async () => {
  await vi.dynamicImportSettled();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  restoreWorld();
  window.localStorage.clear();
  window.sessionStorage.clear();
  document.body.innerHTML = '';
  document.head.innerHTML = '';
  for (const a of [...document.documentElement.attributes]) {
    document.documentElement.removeAttribute(a.name);
  }
  window.history.replaceState(null, '', '/');
});

// Every findBy and waitFor waits up to 5 s: a slow shared runner must not fail a
// test that only waits for a screen to settle (owner decision D105).
configure({ asyncUtilTimeout: 5000 });
