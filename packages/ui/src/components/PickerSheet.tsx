// The ONE sheet every picker opens on a phone (UX-100): the number keypad, the time columns, a list with many
// options. Built on the one overlay (Dialog): a bottom sheet at phone width, a small dialog beside it. The title is the
// setting's name, the big value shows what is picked now, Cancel and Done sit in the foot, the close x in the head.
// Focus is trapped and Escape closes (Dialog). The input applies its value only on Done.
import { useEffect, useState, type ReactNode } from 'react';
import { Dialog } from './Dialog';

/** The width at which pickers open as a sheet instead of inline: the sheet's own phone breakpoint (40rem). */
export const PICKER_SHEET_QUERY = '(max-width: 40rem)';

/** True at phone width. Read once and kept current; false where the browser cannot tell. */
export function usePickerSheet(): boolean {
  const get = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(PICKER_SHEET_QUERY).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const q = window.matchMedia(PICKER_SHEET_QUERY);
    const fn = () => setOn(q.matches);
    fn();
    q.addEventListener('change', fn);
    return () => q.removeEventListener('change', fn);
  }, []);
  return on;
}

export function PickerSheet({
  title,
  value,
  children,
  onCancel,
  onDone,
  doneDisabled = false,
  doneLabel = 'Done',
  cancelLabel = 'Cancel',
}: {
  /** The setting's name. */
  title: string;
  /** The big current value ("04:00"). Leave out when the body draws its own (the keypad). */
  value?: string | undefined;
  children: ReactNode;
  onCancel: () => void;
  /** Applies the value. Left out, the sheet has no Done (a sheet of links such as the phone tab bar's More, LOOK224). */
  onDone?: (() => void) | undefined;
  doneDisabled?: boolean | undefined;
  doneLabel?: string | undefined;
  cancelLabel?: string | undefined;
}) {
  return (
    <Dialog
      title={title}
      size="keypad"
      onClose={onCancel}
      cancelLabel={cancelLabel}
      initialFocus="first"
      {...(onDone
        ? { primary: { label: doneLabel, onPress: onDone, disabled: doneDisabled } }
        : {})}
    >
      {value === undefined ? null : (
        <output className="ds-picker-sheet__value" aria-live="polite">
          {value}
        </output>
      )}
      {children}
    </Dialog>
  );
}
