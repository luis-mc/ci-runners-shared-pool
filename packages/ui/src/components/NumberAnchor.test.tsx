// @vitest-environment jsdom
// CRSP500: a NumberField can carry the id of a deep link on its own field box, and an EditBar can carry a tick
// beside Save.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { NumberField } from './Controls';
import { EditBar } from './EditBar';
import { FieldGrid } from './layout';

afterEach(cleanup);

describe('NumberField anchorId', () => {
  it('sets the id on the field box, which stays a direct child of its grid', () => {
    const { container } = render(
      <FieldGrid>
        <NumberField
          label="Longest wait"
          value={2}
          anchorId="gate-max-wait"
          onChange={() => {}}
        />
      </FieldGrid>,
    );
    const anchor = container.querySelector('#gate-max-wait');
    expect(anchor?.classList.contains('ds-field')).toBe(true);
    expect(anchor?.parentElement?.classList.contains('ds-field-grid')).toBe(true);
  });

  it('sets no id without it', () => {
    const { container } = render(
      <NumberField label="Longest wait" value={2} onChange={() => {}} />,
    );
    expect(container.querySelector('.ds-field')?.hasAttribute('id')).toBe(false);
  });
});

describe('EditBar confirm', () => {
  it('draws the tick in the bar, beside Save', () => {
    render(
      <MemoryRouter>
        <EditBar
          changes={1}
          onSave={() => {}}
          onCancel={() => {}}
          submit={false}
          holdReason="Tick the box to confirm."
          confirm={
            <label>
              Yes
              <input type="checkbox" />
            </label>
          }
        />
      </MemoryRouter>,
    );
    const bar = screen.getByRole('checkbox').closest('.ds-action-bar');
    expect(bar).not.toBeNull();
    expect(bar?.contains(screen.getByRole('button', { name: 'Save' }))).toBe(true);
    expect(bar?.textContent).toContain('Unsaved changes (1)');
  });
});
