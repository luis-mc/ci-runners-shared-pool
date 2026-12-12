import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RowTimelineNote } from './RowTimelineNote';

afterEach(cleanup);

describe('RowTimelineNote (LOOK347)', () => {
  it('is a list row that holds the note', () => {
    render(
      <ul>
        <RowTimelineNote>Loading the steps</RowTimelineNote>
      </ul>,
    );
    expect(screen.getByRole('listitem').textContent).toBe('Loading the steps');
  });
});
