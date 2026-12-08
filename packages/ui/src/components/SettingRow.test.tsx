// CRSP747: a viewer sees why "Use the default" cannot be pressed (components.md 133, `locked`).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SettingRow } from './SettingRow';

afterEach(cleanup);

describe('SettingRow locked', () => {
  it('disables Use the default and says why', () => {
    render(
      <SettingRow
        name="Keep job history"
        control={<span>field</span>}
        defaultText="90 days"
        same={false}
        onUseDefault={() => undefined}
        locked="Only an admin changes settings."
      />,
    );
    const b = screen.getByTitle('Use the default for Keep job history');
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Only an admin changes settings.')).toBeTruthy();
  });
});
