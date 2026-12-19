// Component 113: "Saved · Undo" (LOOK413, D770). A change that saves at once says so for a few seconds and offers Undo, which puts
// the old value back. It is a done message with one action; it goes quiet by itself. The page passes the change (a `token` that is
// new for each save) and what Undo does; the part keeps the time.
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { SAVED_MS } from './EditBar';
import { Message } from './Message';

export const SAVED_UNDO_WORDS = {
  saved: 'Saved',
  undo: 'Undo',
  undoing: 'Undoing',
  undone: 'Undone',
} as const;

export function SavedUndo({
  token,
  what,
  onUndo,
  undoing = false,
  undone = false,
}: {
  /** Changes with every save; undefined when nothing was saved yet. */
  token: number | undefined;
  /** What was saved, in a few words ("Share of this PC: 60%"). */
  what?: string | undefined;
  onUndo: () => void;
  undoing?: boolean | undefined;
  /** The last change was undone: the words say so. */
  undone?: boolean | undefined;
}) {
  const [shown, setShown] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (token === undefined) return undefined;
    setShown(token);
    const t = setTimeout(() => setShown(undefined), SAVED_MS + 2000);
    return () => clearTimeout(t);
  }, [token]);
  if (shown === undefined || shown !== token) return null;
  return (
    <Message
      tone="done"
      dismissible={false}
      action={
        undone ? undefined : (
          <Button onPress={onUndo} busy={undoing} busyLabel={SAVED_UNDO_WORDS.undoing}>
            {SAVED_UNDO_WORDS.undo}
          </Button>
        )
      }
    >
      {undone
        ? `${SAVED_UNDO_WORDS.undone}${what ? ` · ${what}` : ''}`
        : `${SAVED_UNDO_WORDS.saved}${what ? ` · ${what}` : ''}`}
    </Message>
  );
}
