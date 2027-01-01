// One live connection per browser (CRSP907). A browser allows 6 HTTP/1.1 connections per host. Every console tab kept
// its own event stream open for good, so with six tabs the streams held every connection and the ordinary requests
// of a page (repositories, jobs) queued behind them: the page stayed on Loading although the controller answered in
// milliseconds. Now the tabs of one browser take a lock (Web Locks): the tab that holds it opens the one stream and
// passes each event on to the other tabs over a BroadcastChannel. When that tab closes, the lock moves to another tab,
// whose new stream starts with a snapshot, so shown data is replaced before new events are trusted (R5.7). Without
// Web Locks or BroadcastChannel each tab opens its own stream, as before.
import { EVENT_TYPES, type EventSourceFactory, type EventSourceLike } from './store';

type Handler = (e: { data: string; lastEventId?: string }) => void;

type Message =
  | { t: 'ev'; name: string; data: string; id?: string }
  | { t: 'open' }
  | { t: 'error' }
  | { t: 'hello' };

export interface ChannelLike {
  postMessage(m: Message): void;
  onmessage: ((e: { data: Message }) => void) | null;
  close(): void;
}

export interface LocksLike {
  request(
    name: string,
    options: { signal?: AbortSignal },
    callback: () => Promise<unknown>,
  ): Promise<unknown>;
}

export interface SharedEnv {
  locks: LocksLike;
  channel: (name: string) => ChannelLike;
  native: EventSourceFactory;
}

/** Several tabs that join within this time cause one new stream, so each of them gets a snapshot (R5.7). */
export const JOIN_WAIT_MS = 200;

class Client implements EventSourceLike {
  onopen: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: Handler | null = null;
  private readonly listeners = new Map<string, Handler[]>();
  constructor(private readonly hub: Hub) {}
  addEventListener(type: string, fn: Handler): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  close(): void {
    this.hub.leave(this);
  }
  deliver(name: string, e: { data: string; lastEventId?: string }): void {
    if (name === 'message') this.onmessage?.(e);
    for (const fn of this.listeners.get(name) ?? []) fn(e);
  }
}

class Hub {
  private readonly clients = new Set<Client>();
  private readonly channel: ChannelLike;
  private readonly abort = new AbortController();
  private release: (() => void) | undefined;
  private leader = false;
  private native: EventSourceLike | undefined;
  private joinTimer: ReturnType<typeof setTimeout> | undefined;
  private gone = false;

  constructor(
    private readonly url: string,
    private readonly env: SharedEnv,
    private readonly onEmpty: () => void,
  ) {
    const name = `crsp-live:${url}`;
    this.channel = env.channel(name);
    this.channel.onmessage = (e) => this.receive(e.data);
    env.locks
      .request(
        name,
        { signal: this.abort.signal },
        () =>
          new Promise<void>((resolve) => {
            if (this.gone) {
              resolve();
              return;
            }
            this.release = resolve;
            this.leader = true;
            if (this.clients.size > 0) this.openNative();
          }),
      )
      .catch(() => undefined); // an aborted request: this tab left before it became the leader
  }

  join(): Client {
    const c = new Client(this);
    this.clients.add(c);
    if (this.leader) this.askForSnapshot();
    else this.channel.postMessage({ t: 'hello' });
    return c;
  }

  leave(c: Client): void {
    this.clients.delete(c);
    if (this.clients.size > 0 || this.gone) return;
    this.gone = true;
    if (this.joinTimer) clearTimeout(this.joinTimer);
    this.native?.close();
    this.native = undefined;
    this.abort.abort();
    this.release?.();
    this.channel.onmessage = null;
    this.channel.close();
    this.onEmpty();
  }

  private receive(m: Message): void {
    if (m.t === 'hello') {
      if (this.leader) this.askForSnapshot();
      return;
    }
    if (this.leader) return; // the leader's own stream feeds its clients directly
    if (m.t === 'open') for (const c of this.clients) c.onopen?.({});
    else if (m.t === 'error') for (const c of this.clients) c.onerror?.({});
    else this.fan(m.name, { data: m.data, ...(m.id ? { lastEventId: m.id } : {}) });
  }

  private fan(name: string, e: { data: string; lastEventId?: string }): void {
    for (const c of [...this.clients]) c.deliver(name, e);
  }

  /** A tab joined: a new stream begins with a snapshot, which every tab (the new one included) takes. */
  private askForSnapshot(): void {
    if (!this.native) {
      this.openNative();
      return;
    }
    if (this.joinTimer) return;
    this.joinTimer = setTimeout(() => {
      this.joinTimer = undefined;
      if (this.leader && !this.gone) this.openNative();
    }, JOIN_WAIT_MS);
  }

  private openNative(): void {
    this.native?.close();
    const src = this.env.native(this.url);
    this.native = src;
    src.onopen = () => {
      if (this.native !== src) return;
      this.channel.postMessage({ t: 'open' });
      for (const c of this.clients) c.onopen?.({});
    };
    src.onerror = () => {
      if (this.native !== src) return;
      src.close();
      this.native = undefined;
      this.channel.postMessage({ t: 'error' });
      for (const c of [...this.clients]) c.onerror?.({});
    };
    const pass = (name: string) => (e: { data: string; lastEventId?: string }) => {
      if (this.native !== src) return;
      this.channel.postMessage({
        t: 'ev',
        name,
        data: e.data,
        ...(e.lastEventId ? { id: e.lastEventId } : {}),
      });
      this.fan(name, e);
    };
    src.onmessage = pass('message');
    for (const t of EVENT_TYPES) src.addEventListener(t, pass(t));
  }
}

/**
 * An event-stream factory that shares one stream between the tabs of a browser. `env` is the browser's Web Locks and
 * BroadcastChannel (a test passes fakes); when the browser has no such parts the factory is the plain one.
 */
export function createSharedFactory(
  env: SharedEnv | undefined,
  plain: EventSourceFactory,
): EventSourceFactory {
  if (!env) return plain;
  const hubs = new Map<string, Hub>();
  return (url) => {
    let hub = hubs.get(url);
    if (!hub) {
      const made = new Hub(url, env, () => {
        if (hubs.get(url) === made) hubs.delete(url);
      });
      hubs.set(url, made);
      hub = made;
    }
    return hub.join();
  };
}

/** The browser's parts, or undefined where a browser lacks them. */
export function browserEnv(plain: EventSourceFactory): SharedEnv | undefined {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return undefined;
  if (typeof BroadcastChannel === 'undefined') return undefined;
  return {
    locks: navigator.locks as unknown as LocksLike,
    channel: (name) => new BroadcastChannel(name) as unknown as ChannelLike,
    native: plain,
  };
}
