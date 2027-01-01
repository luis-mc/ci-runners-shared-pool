import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  JOIN_WAIT_MS,
  createSharedFactory,
  type ChannelLike,
  type LocksLike,
  type SharedEnv,
} from './sharedStream';
import type { EventSourceLike } from './store';

// CRSP907: a browser allows 6 HTTP/1.1 connections per host; a stream per tab used them all.
class FakeSource implements EventSourceLike {
  static all: FakeSource[] = [];
  onopen: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  closed = false;
  private readonly by = new Map<string, ((e: { data: string }) => void)[]>();
  constructor(readonly url: string) {
    FakeSource.all.push(this);
  }
  addEventListener(t: string, fn: (e: { data: string }) => void) {
    this.by.set(t, [...(this.by.get(t) ?? []), fn]);
  }
  close() {
    this.closed = true;
  }
  emit(t: string, data: string) {
    for (const fn of this.by.get(t) ?? []) fn({ data });
  }
  get open() {
    return FakeSource.all.filter((s) => !s.closed);
  }
}

/** Web Locks and BroadcastChannel of one browser, shared by the fake tabs. */
function browser() {
  const held = new Map<string, { release: () => void } | undefined>();
  const waiting = new Map<string, (() => void)[]>();
  const channels = new Map<string, Set<ChannelLike>>();
  const grant = (name: string, cb: () => Promise<unknown>) => {
    const entry = { release: () => undefined as void };
    held.set(name, entry);
    void cb().then(() => {
      held.delete(name);
      waiting.get(name)?.shift()?.();
    });
    return entry;
  };
  const locks: LocksLike = {
    request: (name, options, cb) =>
      new Promise((resolve, reject) => {
        const run = () => {
          if (options.signal?.aborted) {
            reject(new Error('aborted'));
            return;
          }
          grant(name, cb);
          resolve(undefined);
        };
        if (!held.has(name)) run();
        else {
          waiting.set(name, [...(waiting.get(name) ?? []), run]);
          options.signal?.addEventListener('abort', () => {
            waiting.set(
              name,
              (waiting.get(name) ?? []).filter((f) => f !== run),
            );
            reject(new Error('aborted'));
          });
        }
      }),
  };
  const tab = (): SharedEnv => ({
    locks,
    channel: (name) => {
      const ch: ChannelLike = {
        onmessage: null,
        postMessage(m) {
          for (const other of channels.get(name) ?? [])
            if (other !== ch) other.onmessage?.({ data: m });
        },
        close() {
          channels.get(name)?.delete(ch);
        },
      };
      channels.set(name, (channels.get(name) ?? new Set()).add(ch));
      return ch;
    },
    native: (url) => new FakeSource(url),
  });
  return { tab };
}

const flush = () => vi.advanceTimersByTimeAsync(JOIN_WAIT_MS + 10);

beforeEach(() => {
  vi.useFakeTimers();
  FakeSource.all = [];
});
afterEach(() => vi.useRealTimers());

function listen(src: EventSourceLike) {
  const got: string[] = [];
  src.onmessage = (e) => got.push(e.data);
  src.addEventListener('snapshot', (e) => got.push(`snapshot:${e.data}`));
  src.addEventListener('job.queued', (e) => got.push(`queued:${e.data}`));
  return got;
}

describe('one live connection per browser (CRSP907)', () => {
  it('opens one stream for six tabs and gives each tab the events', async () => {
    const b = browser();
    const tabs = Array.from({ length: 6 }, () =>
      createSharedFactory(b.tab(), (u) => new FakeSource(u)),
    );
    const got = tabs.map((f) => listen(f('/api/v1/events')));
    await flush();
    expect(FakeSource.all.filter((s) => !s.closed)).toHaveLength(1);
    const native = FakeSource.all.find((s) => !s.closed)!;
    native.emit('snapshot', '1');
    native.emit('job.queued', '2');
    for (const g of got) expect(g).toEqual(['snapshot:1', 'queued:2']);
  });

  it('a tab that joins later takes a new snapshot from a new stream', async () => {
    const b = browser();
    const first = createSharedFactory(b.tab(), (u) => new FakeSource(u));
    const a = listen(first('/api/v1/events'));
    await flush();
    FakeSource.all[0]!.emit('snapshot', 'old');
    const second = createSharedFactory(b.tab(), (u) => new FakeSource(u));
    const late = listen(second('/api/v1/events'));
    await flush();
    expect(FakeSource.all[0]!.closed).toBe(true);
    const open = FakeSource.all.filter((s) => !s.closed);
    expect(open).toHaveLength(1);
    open[0]!.emit('snapshot', 'new');
    expect(late).toEqual(['snapshot:new']);
    expect(a).toEqual(['snapshot:old', 'snapshot:new']);
  });

  it('the next tab takes over the stream when the tab that held it closes', async () => {
    const b = browser();
    const lead = createSharedFactory(b.tab(), (u) => new FakeSource(u))('/api/v1/events');
    const other = createSharedFactory(
      b.tab(),
      (u) => new FakeSource(u),
    )('/api/v1/events');
    const got = listen(other);
    await flush();
    expect(FakeSource.all.filter((s) => !s.closed)).toHaveLength(1);
    lead.close();
    await flush();
    const open = FakeSource.all.filter((s) => !s.closed);
    expect(open).toHaveLength(1);
    open[0]!.emit('snapshot', 'again');
    expect(got).toEqual(['snapshot:again']);
  });

  it('tells every tab when the stream drops, so each asks again', async () => {
    const b = browser();
    const f1 = createSharedFactory(b.tab(), (u) => new FakeSource(u));
    const f2 = createSharedFactory(b.tab(), (u) => new FakeSource(u));
    const s1 = f1('/api/v1/events');
    const s2 = f2('/api/v1/events');
    const errors = vi.fn();
    s1.onerror = errors;
    s2.onerror = errors;
    await flush();
    FakeSource.all.find((s) => !s.closed)!.onerror?.({});
    expect(errors).toHaveBeenCalledTimes(2);
  });

  it('is the plain stream where the browser has no Web Locks', () => {
    const plain = vi.fn((u: string) => new FakeSource(u));
    createSharedFactory(undefined, plain)('/x');
    expect(plain).toHaveBeenCalledOnce();
  });
});
