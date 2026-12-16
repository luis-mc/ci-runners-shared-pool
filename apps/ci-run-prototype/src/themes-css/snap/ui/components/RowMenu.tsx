// A row menu (LOOK411, D762): one button at the end of a row that opens a short list of choices for that row (Change size:
// Automatic, Light, Normal, Heavy). The choice in force is marked; a press on a choice closes the menu and reports it. Same dismiss
// behaviour as every popover (a press outside or Escape closes it). The page passes the choices; busy and disabled come from the
// shared Button.
import { useState } from 'react';
import { Button } from './Button';
import { usePopoverDismiss } from './Popover';

export interface RowMenuItem {
  value: string;
  label: string;
  /** The choice that holds now: marked, and pressing it again changes nothing. */
  current?: boolean | undefined;
}

export function RowMenu({
  label,
  name,
  items,
  onPick,
  busy,
  busyLabel,
  disabled,
  reason,
}: {
  /** The visible word of the button: "Change size". */
  label: string;
  /** What the menu acts on, read after the word by a screen reader. */
  name: string;
  items: readonly RowMenuItem[];
  onPick: (value: string) => void;
  busy?: boolean | undefined;
  busyLabel?: string | undefined;
  disabled?: boolean | undefined;
  reason?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const { buttonRef, panelRef } = usePopoverDismiss<HTMLSpanElement, HTMLDivElement>(open, () => setOpen(false));
  return (
    <div className="ds-usermenu">
      <span ref={buttonRef}>
        <Button
          onPress={() => setOpen((o) => !o)}
          busy={busy}
          busyLabel={busyLabel}
          disabled={disabled}
          reason={reason}
          title={`${label}: ${name}`}
          expanded={open}
        >
          {label}
        </Button>
      </span>
      {open ? (
        <div ref={panelRef} className="ds-popover" role="group" aria-label={`${label}: ${name}`}>
          {items.map((it) => (
            <Button
              key={it.value}
              kind={it.current ? 'primary' : 'default'}
              onPress={() => {
                setOpen(false);
                if (!it.current) onPick(it.value);
              }}
            >
              {it.current ? `${it.label} (now)` : it.label}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
