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

// LOOK445: the toggle form is the plain field.
describe('SettingRow toggle', () => {
  it('shows the control and no pool default or Use the default button', () => {
    render(
      <SettingRow
        name="Public repositories"
        toggle
        control={<span>switch</span>}
        defaultText="Off"
        same={false}
        onUseDefault={() => undefined}
      />,
    );
    expect(screen.getByText('switch')).toBeTruthy();
    expect(screen.queryByText(/Pool default/)).toBeNull();
    expect(screen.queryByTitle('Use the default for Public repositories')).toBeNull();
  });
});
