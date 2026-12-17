// LOOK270 (WP5): the prototype keeps its changeable state (settings, audit log, registry, shared services) in module
// stores that only React hooks read. A headless React root mounts those hooks once; the adapter reads their latest
// state from here, so an action (`saveSetting`, `cleanUpNow`, ...) shows in the next API answer.
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useRegistry, type RegStore } from '../../../registry217';
import { useServices, type SvcStore } from '../../../services217data';
import { useStore, type Store } from '../../../store';

let reg: RegStore | undefined;
let svc: SvcStore | undefined;
let store: Store | undefined;

function Probe() {
  reg = useRegistry();
  svc = useServices();
  store = useStore();
  return null;
}

let mounted = false;
function mount(): void {
  if (mounted) return;
  mounted = true;
  const root = createRoot(document.createElement('div'));
  flushSync(() => root.render(createElement(Probe)));
}

export const registryState = (): RegStore => {
  mount();
  return reg as RegStore;
};
export const servicesState = (): SvcStore => {
  mount();
  return svc as SvcStore;
};
export const storeState = (): Store => {
  mount();
  return store as Store;
};
