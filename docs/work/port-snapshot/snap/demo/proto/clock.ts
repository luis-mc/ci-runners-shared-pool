// LOOK270: the clock of the prototype's sample data, as the Themes as CSS console sees it.
// Sim second 0 is today at 07:53:32 (the time `clock(t)` of the prototype prints), so every ISO time the adapter sends
// reads the same clock time as the old prototype. `Date.now()` and `new Date()` of this page answer the sim time, so the
// console's elapsed times and "live 07:58:32" agree with the data; a paused page (`?pause=1`) holds still.
// The clock follows the Review bar when `<ProtoClockBridge/>` is mounted (bridge.tsx); alone it reads `?t=`, `?preset=`,
// `?pause=1` as sim.tsx does and ticks once a second, like the old prototype.
import { END } from '../../../data';
import { DEMO_T } from '../../../demo';
import { PRESETS } from '../../../sim';

const START_OF_RECORDING = 7 * 3600 + 53 * 60 + 32;
const RealDate = Date;
const realNow = () => RealDate.now();

type Tick = (prev: number, next: number) => void;

class ProtoClock {
  t: number;
  paused: boolean;
  /** Real time (ms) of the last whole-second change, to move `Date.now()` smoothly between ticks. */
  private tickedAt = realNow();
  private readonly dayStart: number;
  private timer: number | undefined;
  private driven = false;
  private readonly listeners = new Set<Tick>();

  constructor() {
    const q = new URLSearchParams(window.location.search);
    const preset = PRESETS.find((p) => p.id === q.get('preset'));
    const t0 = preset ? preset.t : (DEMO_T ?? Number(q.get('t') ?? '30'));
    this.t = Number.isFinite(t0) ? t0 : 30;
    this.paused = q.get('pause') === '1';
    const d = new RealDate();
    d.setHours(0, 0, 0, 0);
    this.dayStart = d.getTime();
  }

  /** The sim time in ms since 1970. */
  now(): number {
    const frac = this.paused ? 0 : Math.min(999, realNow() - this.tickedAt);
    return this.dayStart + (START_OF_RECORDING + this.t) * 1000 + frac;
  }

  /** The ISO time of a simulated second. */
  iso(t: number): string {
    return new RealDate(this.dayStart + (START_OF_RECORDING + t) * 1000).toISOString();
  }

  /** The ISO time of a clock time `dayOffset` days from today (the audit log says `Yesterday 23:12`). */
  isoAtClock(dayOffset: number, h: number, m: number, sec = 0): string {
    return new RealDate(
      this.dayStart + dayOffset * 86400000 + ((h * 60 + m) * 60 + sec) * 1000,
    ).toISOString();
  }

  onTick(fn: Tick): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Go to a second. A listener hears every change, a jump included. */
  set(t: number, paused = this.paused): void {
    const prev = this.t;
    this.paused = paused;
    this.t = t;
    this.tickedAt = realNow();
    if (prev !== t) for (const l of this.listeners) l(prev, t);
    this.sync();
  }

  /** The Review bar (bridge.tsx) drives the clock: the own timer stops. */
  drive(t: number, paused: boolean): void {
    this.driven = true;
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
    this.set(t, paused);
  }

  start(): void {
    this.sync();
  }

  private sync(): void {
    if (this.driven) return;
    if (this.paused && this.timer !== undefined) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
    if (!this.paused && this.timer === undefined)
      this.timer = window.setInterval(
        () => this.set(this.t >= END ? -25 : this.t + 1),
        1000,
      );
  }

  jump = (t: number) => this.set(t);
  pause = () => this.set(this.t, true);
  play = () => this.set(this.t, false);
}

export const protoClock = new ProtoClock();

/** `Date.now()` and `new Date()` answer the sim time on this page (the console computes every age from them). */
export function installSimDate(): void {
  class SimDate extends RealDate {
    constructor(...args: number[]) {
      if (args.length === 0) super(protoClock.now());
      else super(...(args as [number, number]));
    }
    static override now(): number {
      return protoClock.now();
    }
  }
  (globalThis as unknown as { Date: unknown }).Date = SimDate;
}

export const isoOf = (t: number): string => protoClock.iso(t);
export const epochOf = (t: number): number => Date.parse(protoClock.iso(t));
