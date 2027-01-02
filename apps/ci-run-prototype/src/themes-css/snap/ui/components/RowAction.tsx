// Component 57: the row action. The one button at the end of a table row that opens what the row is (UX-72).
// Its words come from the Row action words of content.md: Open run, Open, Open job. The group's name is already in
// the row, so the visible word is short and the reader hears it with the name.
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { Text } from './layout';

export function RowAction({
  to,
  label,
  name,
}: {
  to: string;
  /** The visible word, from content.md. */
  label: string;
  /** What it opens, read after the word by a screen reader. */
  name: string;
}) {
  return (
    <Link
      to={to}
      className="ds-button ds-row-action"
      data-kind="default"
      data-button
      role="button"
      aria-label={`${label}: ${name}`}
    >
      {label}
    </Link>
  );
}

/**
 * The row action that acts on the row and opens no page (Remove). Same place and same one-line word as `RowAction`;
 * a reader hears the word and the name (`Remove: runner-1`).
 */
type RowPressSpec = Parameters<typeof RowPressAction>[0]['press'];

export function RowPressAction({
  press,
  label,
  name,
}: {
  press: {
    label?: string | undefined;
    onPress: () => void;
    busy?: boolean | undefined;
    busyLabel?: string | undefined;
    kind?: 'default' | 'danger' | undefined;
    disabled?: boolean | undefined;
    reason?: string | undefined;
    text?: string | undefined;
    then?: (RowPressSpec & { label: string }) | undefined;
  };
  /** The visible word, from content.md. */
  label: string;
  /** What it acts on, read after the word by a screen reader. */
  name: string;
}) {
  if (press.text !== undefined) return <Text>{press.text}</Text>;
  const first = (
    <Button
      kind={press.kind ?? 'default'}
      onPress={press.onPress}
      busy={press.busy}
      busyLabel={press.busyLabel}
      disabled={press.disabled}
      reason={press.reason}
      title={`${press.label ?? label}: ${name}`}
    >
      {press.label ?? label}
    </Button>
  );
  if (!press.then) return first;
  return (
    <>
      {first} <RowPressAction press={press.then} label={press.then.label} name={name} />
    </>
  );
}
