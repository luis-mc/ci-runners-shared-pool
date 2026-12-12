// LOOK276 (D510) and LOOK314: the flow of a run, its connectors and the lit route.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RunFlow, type RunFlowNode, type RunFlowWords } from './RunFlow';

const words: RunFlowWords = {
  group: (n) => `${n} jobs`,
  show: 'Show all jobs',
  hide: 'Hide jobs',
  blocked: 'Waiting for another job',
  after: 'after',
  label: 'Run flow',
};
const node = (id: string, extra: Partial<RunFlowNode> = {}): RunFlowNode => ({
  id,
  label: id,
  status: 'ok',
  word: 'passed',
  ...extra,
});

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  // Every box gets its own place, so each connector has its own path.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element,
  ) {
    const t = this.textContent ?? '';
    const x = (t.charCodeAt(0) || 1) * 10;
    const y = (t.charCodeAt(1) || 1) * 3;
    return {
      left: x,
      right: x + 40,
      top: y,
      bottom: y + 20,
      width: 40,
      height: 20,
      x,
      y,
      toJSON: () => ({}),
    };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const itemOf = (items: HTMLElement[], name: string) =>
  items.find((e) => e.querySelector('.ds-runflow__name')?.textContent === name)!;
const nodes = [
  node('plan'),
  node('build'),
  node('ship', { blocked: true, status: 'waiting', word: 'waiting' }),
];
const edges: [string, string][] = [
  ['plan', 'build'],
  ['build', 'ship'],
];

describe('RunFlow', () => {
  it('says so when there are no jobs', () => {
    render(<RunFlow nodes={[]} edges={[]} words={words} empty="No jobs" />);
    expect(screen.getByText('No jobs')).toBeTruthy();
  });
  it('puts jobs in columns by dependency and draws one connector per edge', () => {
    const { container } = render(
      <RunFlow nodes={nodes} edges={edges} words={words} empty="" />,
    );
    expect(container.querySelectorAll('.ds-runflow__col')).toHaveLength(3);
    expect(container.querySelectorAll('.ds-runflow__edge')).toHaveLength(2);
    expect(screen.getByRole('group', { name: 'Run flow' })).toBeTruthy();
  });
  it('says what a job waits for, and marks a blocked one', () => {
    const { container } = render(
      <RunFlow nodes={nodes} edges={edges} words={words} empty="" />,
    );
    expect(screen.getByText('after: build')).toBeTruthy();
    const ship = [...container.querySelectorAll('.ds-runflow__node')].find((e) =>
      e.textContent?.includes('ship'),
    );
    expect(ship?.hasAttribute('data-blocked')).toBe(true);
    expect(ship?.textContent).toContain(words.blocked);
  });
  it('lights the lines and the far boxes of the box under the pointer, and clears on leave', () => {
    const { container } = render(
      <RunFlow nodes={nodes} edges={edges} words={words} empty="" />,
    );
    const root = container.querySelector('.ds-runflow') as HTMLElement;
    const items = [...container.querySelectorAll<HTMLElement>('.ds-runflow__item')];
    expect(root.hasAttribute('data-active')).toBe(false);
    const build = itemOf(items, 'build');
    fireEvent.pointerEnter(build);
    expect(root.hasAttribute('data-active')).toBe(true);
    expect(container.querySelectorAll('.ds-runflow__edge[data-lit]')).toHaveLength(2);
    expect(container.querySelectorAll('.ds-runflow__item[data-lit]')).toHaveLength(3);
    fireEvent.pointerLeave(build);
    expect(root.hasAttribute('data-active')).toBe(false);
    expect(container.querySelectorAll('.ds-runflow__edge[data-lit]')).toHaveLength(0);
  });
  it('lights only the lines at an end box', () => {
    const { container } = render(
      <RunFlow nodes={nodes} edges={edges} words={words} empty="" />,
    );
    const plan = itemOf(
      [...container.querySelectorAll<HTMLElement>('.ds-runflow__item')],
      'plan',
    );
    fireEvent.focus(plan);
    expect(container.querySelectorAll('.ds-runflow__edge[data-lit]')).toHaveLength(1);
    fireEvent.blur(plan);
    expect(container.querySelectorAll('.ds-runflow__edge[data-lit]')).toHaveLength(0);
  });
  it('folds three jobs of a matrix into one box that opens with its toggle', () => {
    const grouped = ['t1', 't2', 't3'].map((id) => node(id, { group: 'tests' }));
    const { container } = render(
      <RunFlow nodes={grouped} edges={[]} words={words} empty="" />,
    );
    expect(container.querySelectorAll('.ds-runflow__group')).toHaveLength(1);
    expect(screen.getByText('3 jobs')).toBeTruthy();
    const toggle = screen.getByRole('button', { name: 'Show all jobs' });
    fireEvent.click(toggle);
    expect(
      container.querySelectorAll('.ds-runflow__members .ds-runflow__node'),
    ).toHaveLength(3);
    expect(
      screen.getByRole('button', { name: 'Hide jobs' }).getAttribute('aria-expanded'),
    ).toBe('true');
  });
  it('makes a job with an open handler a button', () => {
    const onOpen = vi.fn();
    render(<RunFlow nodes={[node('a', { onOpen })]} edges={[]} words={words} empty="" />);
    fireEvent.click(screen.getByRole('button', { name: /a/ }));
    expect(onOpen).toHaveBeenCalled();
  });
});
