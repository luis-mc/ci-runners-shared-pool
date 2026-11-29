import { describe, expect, it } from 'vitest';
import {
  domLayoutSource,
  judgeLayout,
  measureDomLayout,
  LAYOUT_WIDTHS,
  type KnownLayoutBreach,
} from './dom-layout.ts';

// Self-test of the DOM layout checker's pure parts (the ratchet judge, the widths, the injected source).
// The measurement itself runs in a browser: see dom-layout-example.spec.ts.
const known: KnownLayoutBreach[] = [
  { screen: 'home', width: 360, rule: 'gap', task: 'T1' },
];

describe('dom layout judge', () => {
  it('measures at 360, 393 and 1300 px', () => {
    expect(LAYOUT_WIDTHS.map((s) => s.width)).toEqual([360, 393, 1300]);
  });
  it('fails an unknown breach', () => {
    const r = judgeLayout('home', [{ width: 393, rule: 'overflow', text: 'x' }], known);
    expect(r.unknown).toHaveLength(1);
  });
  it('accepts a listed breach and fails a listed breach that is gone', () => {
    expect(judgeLayout('home', [{ width: 360, rule: 'gap', text: 'x' }], known)).toEqual({
      unknown: [],
      stale: [],
    });
    expect(judgeLayout('home', [], known).stale).toHaveLength(1);
  });
  it('a star width covers every width; other screens are not touched', () => {
    const star: KnownLayoutBreach[] = [
      { screen: 'home', width: '*', rule: 'gap', task: 'T1' },
    ];
    expect(
      judgeLayout('home', [{ width: 1300, rule: 'gap', text: 'x' }], star).unknown,
    ).toEqual([]);
    expect(judgeLayout('other', [], star).stale).toEqual([]);
  });
  it('judges the clipped-text rule like every other rule (CRSP210)', () => {
    expect(
      judgeLayout('jobs', [{ width: 1300, rule: 'clipped-text', text: 'x' }], []).unknown,
    ).toHaveLength(1);
    expect(domLayoutSource()).toContain("add('clipped-text'");
  });
  it('judges the time-one-line rule like every other rule (LOOK49)', () => {
    expect(
      judgeLayout('audit', [{ width: 360, rule: 'time-one-line', text: 'x' }], [])
        .unknown,
    ).toHaveLength(1);
    expect(domLayoutSource()).toContain("add('time-one-line'");
  });
  it('judges the pane-width rule like every other rule (CRSP391)', () => {
    expect(
      judgeLayout('queue', [{ width: 1300, rule: 'pane-width', text: 'x' }], []).unknown,
    ).toHaveLength(1);
    expect(domLayoutSource()).toContain("add('pane-width'");
  });
  it('judges the meter-align rule like every other rule (CRSP395, UX-92)', () => {
    expect(
      judgeLayout('overview', [{ width: 393, rule: 'meter-align', text: 'x' }], [])
        .unknown,
    ).toHaveLength(1);
    const src = domLayoutSource();
    expect(src).toContain("add('meter-align'");
    // labels, bars (left and width) and values of a list are compared; split values by their numbers and "of" words
    for (const part of ['the labels start', 'the bars start', 'wide', 'the values end'])
      expect(src).toContain(part);
    expect(src).toContain('not inside a MeterList');
    expect(src).toContain('which is not a level bar row');
  });
  it('judges the choice-row rule like every other rule (CRSP428, UX-100)', () => {
    expect(
      judgeLayout('machines', [{ width: 360, rule: 'choice-row', text: 'x' }], [])
        .unknown,
    ).toHaveLength(1);
    const src = domLayoutSource();
    expect(src).toContain("add('choice-row'");
    for (const part of [
      'wraps inside itself',
      'wraps although its answers fit',
      'keeps one answer to a row',
      'UX-22 keeps one answer',
    ])
      expect(src).toContain(part);
    // the injected source must stay valid JavaScript
    expect(() => new Function('return ' + src)).not.toThrow();
  });
  it('builds a source that carries the options', () => {
    const src = domLayoutSource({ primary: '#go', spaceVar: '--s-' });
    expect(src).toContain('"#go"');
    expect(src).toContain('"--s-"');
  });
  it('measures every width and tags the problems with it', async () => {
    const sizes: number[] = [];
    const page = {
      setViewportSize: (s: { width: number; height: number }) => {
        sizes.push(s.width);
        return Promise.resolve();
      },
      evaluate: <T>() =>
        Promise.resolve([{ rule: 'overflow', text: 't' }] as unknown as T),
    };
    const found = await measureDomLayout(page);
    expect(sizes).toEqual([360, 393, 1300]);
    expect(found.map((f) => f.width)).toEqual([360, 393, 1300]);
  });
});
