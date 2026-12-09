import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Every findBy and waitFor waits up to 5 s: a slow shared runner must not fail a
// test that only waits for a screen to settle (owner decision D105).
configure({ asyncUtilTimeout: 5000 });

const STORAGE_KEYS = ['getItem', 'setItem', 'removeItem', 'clear', 'key', 'length'] as const;

// The first look at this worker's jsdom, kept to put back what a test redefines
// on window or on Storage.prototype (isolate: false shares both across files).
const pristine = ((globalThis as Record<string, unknown>).__crspPristine ??= {
  location: Object.getOwnPropertyDescriptor(window, 'location'),
  storage: STORAGE_KEYS.map((k) => [k, Object.getOwnPropertyDescriptor(Storage.prototype, k)] as const),
}) as {
  location: PropertyDescriptor | undefined;
  storage: (readonly [string, PropertyDescriptor | undefined])[];
};

function restoreWindow(): void {
  if (pristine.location) Object.defineProperty(window, 'location', pristine.location);
  for (const [k, d] of pristine.storage) {
    if (d) Object.defineProperty(Storage.prototype, k, d);
    else delete (Storage.prototype as unknown as Record<string, unknown>)[k];
  }
}

// Files share one jsdom and one module graph (isolate: false), so every test
// leaves the world as it found it: DOM, timers, mocks, globals, storage, URL.
afterEach(() => {
  cleanup();
  restoreWindow();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
  window.sessionStorage.clear();
  document.body.innerHTML = '';
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('style');
  for (const a of [...document.documentElement.attributes]) {
    if (a.name.startsWith('data-') || a.name === 'class' || a.name === 'lang') {
      document.documentElement.removeAttribute(a.name);
    }
  }
  window.history.replaceState(null, '', '/');
});
