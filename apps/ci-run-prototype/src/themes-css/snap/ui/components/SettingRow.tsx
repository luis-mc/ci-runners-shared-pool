// LOOK211: one row pattern for a setting that has a pool default: the field with its name and one-line explanation on the
// left, the pool default and, when the value differs, a "Use the default" button on the right (moved from the review
// prototype). LOOK330 (owner): a value equal to the default adds nothing: no "Same as default" line.
import type { ReactNode } from 'react';
import { Button } from './Button';

export function SettingRows({ children }: { children: ReactNode }) {
  return <div className="ds-setting-rows">{children}</div>;
}

export function SettingRow({
  control,
  name,
  defaultText,
  same,
  onUseDefault,
  scope = 'Pool default',
  locked,
  toggle = false,
}: {
  /** The shared field (label, help and the control). */
  control: ReactNode;
  /** The setting's name, for the button's accessible name. */
  name: string;
  /** The default, as the person reads it: "85%", "20 GB". */
  defaultText: string;
  same: boolean;
  onUseDefault: () => void;
  scope?: string;
  /** LOOK215: why the person cannot change it (a viewer): "Use the default" is disabled and says so (UX-38). */
  locked?: string | undefined;
  /** LOOK445: a switch is its own way back, so its row is the plain field: no pool default and no "Use the default" button. */
  toggle?: boolean;
}) {
  if (toggle) {
    return (
      <div className="ds-setting-row" data-plain>
        <div className="ds-setting-row__main">{control}</div>
      </div>
    );
  }
  return (
    <div className="ds-setting-row">
      <div className="ds-setting-row__main">{control}</div>
      <div className="ds-setting-row__aside">
        <span className="ds-setting-row__default">
          {scope}: {defaultText}
        </span>
        {same ? null : (
          <Button
            title={`Use the default for ${name}`}
            disabled={Boolean(locked)}
            reason={locked}
            reasonQuiet
            onPress={onUseDefault}
          >
            Use the default
          </Button>
        )}
      </div>
    </div>
  );
}
