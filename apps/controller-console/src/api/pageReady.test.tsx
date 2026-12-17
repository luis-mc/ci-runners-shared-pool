import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installPageReady, usePageBusy } from './pageReady';

const flag = () => document.documentElement.getAttribute('data-page-ready');
const microtasks = () => act(async () => void (await Promise.resolve()));

function Busy({ active }: { active: boolean }) {
  usePageBusy(active);
  return null;
}

afterEach(cleanup);

describe('data-page-ready (OPS131)', () => {
  it('is false at start and true once nothing is busy', async () => {
    installPageReady();
    expect(flag()).toBe('false');
    await microtasks();
    expect(flag()).toBe('true');
  });

  it('is false while a first load runs and true when it ends, in the commit that ends it', async () => {
    const view = render(<Busy active />);
    await microtasks();
    expect(flag()).toBe('false');
    view.rerender(<Busy active={false} />);
    await microtasks();
    expect(flag()).toBe('true');
  });

  it('stays false until the last of two loads ends, and when a screen goes away mid-load it lets go', async () => {
    const a = render(<Busy active />);
    const b = render(<Busy active />);
    await microtasks();
    a.unmount();
    await microtasks();
    expect(flag()).toBe('false');
    b.unmount();
    await microtasks();
    expect(flag()).toBe('true');
  });

  it('is false while a loading part is on the page', async () => {
    const part = document.createElement('div');
    part.setAttribute('data-state', 'loading');
    document.body.appendChild(part);
    await new Promise<void>((done) => queueMicrotask(() => queueMicrotask(done)));
    await microtasks();
    expect(flag()).toBe('false');
    part.remove();
    await new Promise<void>((done) => queueMicrotask(() => queueMicrotask(done)));
    await microtasks();
    expect(flag()).toBe('true');
  });
});
