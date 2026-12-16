// LOOK211: one row pattern for a setting that has a pool default: the field with its name and one-line explanation on the
// left, the pool default and, when the value differs, a "Use the default" button on the right (moved from the review
// prototype). LOOK330 (owner): a value equal to the default adds nothing: no "Same as default" line.
import type { ReactNode } from 'react';
import { Button } from './Button';

/** LOOK402 words (docs/design-system/next-version/content.md, "Setting defaults, LOOK402"). */
export const SETTING_ROW_WORDS = {
  factory: (value: string) => `crsp's default is ${value} \u00b7`,
  reset: 'Reset',
} as const;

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
  follows = false,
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
  /** LOOK402 (D731): true only where the setting really follows a parent (a repository follows the pool, a runner
      follows the pool). Then the row shows "{scope}: {default}" and "Use the default". Everywhere else the row is the
      plain field, and a value that differs from crsp's own factory value gets one quiet line with Reset (D730). */
  follows?: boolean;
  /** A switch: it is its own way back, so the plain form never adds a reset line. */
  toggle?: boolean;
}) {
  if (!follows) {
    return (
      <div className="ds-setting-row" data-plain>
        <div className="ds-setting-row__main">{control}</div>
        {same || toggle ? null : (
          <div className="ds-setting-row__reset">
            <span className="ds-setting-row__default">
              {SETTING_ROW_WORDS.factory(defaultText)}
            </span>
            <Button
              title={`Reset ${name} to crsp's default`}
              disabled={Boolean(locked)}
              reason={locked}
              reasonQuiet
              onPress={onUseDefault}
            >
              {SETTING_ROW_WORDS.reset}
            </Button>
          </div>
        )}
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
