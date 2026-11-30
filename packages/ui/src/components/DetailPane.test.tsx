// Component 104: the detail pane.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DetailPane } from './DetailPane';

afterEach(cleanup);

describe('DetailPane', () => {
  it('shows the title, the facts, the content slot and the one action', () => {
    render(
      <DetailPane
        title="build-7"
        facts={[['Step', 'Running']]}
        action={<span>the action</span>}
        onClose={() => undefined}
      >
        <p>slot</p>
      </DetailPane>,
    );
    expect(screen.getByRole('complementary', { name: 'build-7' })).toBeTruthy();
    expect(screen.getByText('Step').closest('div')?.textContent).toBe('StepRunning');
    expect(screen.getByText('slot')).toBeTruthy();
    expect(screen.getByText('the action')).toBeTruthy();
  });
  it('closes on Close and on Escape', () => {
    const close = vi.fn();
    render(<DetailPane title="x" onClose={close} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(screen.getByRole('complementary'), { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(2);
  });
  it('leaves out an empty facts list and takes the close word from the page', () => {
    render(
      <DetailPane
        title="x"
        facts={[]}
        words={{ close: 'Cerrar' }}
        onClose={() => undefined}
      />,
    );
    expect(document.querySelector('dl')).toBeNull();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeTruthy();
  });
});
