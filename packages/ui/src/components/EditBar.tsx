// Component 48, edit screens (LOOK21, owner decision D38): the bar of a screen with a form, and the guard that asks
// before the person leaves with unsaved changes. A page passes the number of changes and what Save and Cancel do;
// the part draws "Unsaved changes (n)", keeps Save and Cancel disabled until something changed, and asks
// "Discard changes?" when the person leaves by a link, a tab, Back, or by closing the browser tab.
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom';
import { ActionBar, unsavedStatus } from './ActionBar';
import { Button } from './Button';
import { Dialog } from './Dialog';

export const LEAVE_WORDS = {
  title: 'Discard changes?',
  body: 'You changed this page and did not save. If you leave now, the changes are lost.',
  keep: 'Keep editing',
  discard: 'Discard',
} as const;

/** The question with its two answers, shown when a router blocker holds a move. */
function LeaveQuestion({ blocker }: { blocker: ReturnType<typeof useBlocker> }) {
  if (blocker.state !== 'blocked') return null;
  return (
    <Dialog
      title={LEAVE_WORDS.title}
      cancelLabel={LEAVE_WORDS.keep}
      onClose={() => blocker.reset()}
      primary={{
        label: LEAVE_WORDS.discard,
        kind: 'danger',
        onPress: () => blocker.proceed(),
      }}
    >
      <p>{LEAVE_WORDS.body}</p>
    </Dialog>
  );
}

/** In a data router: holds every in-app move (link, tab, Back and Forward) while `when` is true. */
function RouterLeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(when);
  return <LeaveQuestion blocker={blocker} />;
}

/**
 * Holds a move out of the page while `when` is true. Closing the browser tab, or a reload, shows the browser's own
 * question. In-app moves show "Discard changes?" with Keep editing and Discard (needs the data router; without one
 * only the browser question works).
 */
export function LeaveGuard({ when }: { when: boolean }) {
  const inDataRouter = useContext(UNSAFE_DataRouterContext) !== null;
  useEffect(() => {
    if (!when) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [when]);
  return inDataRouter ? <RouterLeaveGuard when={when} /> : null;
}

export interface EditBarProps {
  /** How many things differ from what is saved. 0 when clean. */
  changes: number;
  onSave: () => void;
  /** Puts the form back to what is saved. */
  onCancel: () => void;
  busy?: boolean | undefined;
  /** True when this person may not save at all (a role); `why` says it. */
  blocked?: boolean | undefined;
  /** The reason of the disabled Save while it is blocked. */
  why?: string | undefined;
  /** Extra words on the left of the bar's status, e.g. a second status line. */
  status?: ReactNode | undefined;
  /** True for a bar inside a form that submits (Enter in a field saves). */
  submit?: boolean | undefined;
  saveLabel?: string | undefined;
  busyLabel?: string | undefined;
  /** Another reason Save is held (a check is running); the bar keeps Save disabled with this reason. */
  holdReason?: string | undefined;
  /**
   * A tick the person must give before Save works (CRSP500, UX-22, UX-38). It sits in the bar beside Save, never
   * up the page, so the way out of a held Save is always in sight.
   */
  confirm?: ReactNode | undefined;
}

export const EDIT_WORDS = {
  saveReason: 'Nothing has changed yet.',
  saved: 'Saved',
} as const;

/** How long "Saved" stays before the bar goes quiet. */
export const SAVED_MS = 4000;
/** How long after a save ended the count may still fall to 0 and show Saved (the screen reloads what it saved). */
const SAVE_SETTLE_MS = 3000;

/** True for a short while after a save ran and left nothing changed. Cancel also ends at 0 but never ran busy. */
function useJustSaved(changes: number, busy: boolean): boolean {
  const [shown, setShown] = useState(false);
  // When the last save ended. The screen reloads what it saved a moment later, so the count can stay above 0 for a
  // short while after the save; it is the save that counts, within the window (a failed save never reaches 0).
  const savedAt = useRef<number | undefined>(undefined);
  const wasBusy = useRef(false);
  useEffect(() => {
    if (busy) {
      wasBusy.current = true;
      savedAt.current = undefined;
      setShown(false);
      return;
    }
    if (wasBusy.current) {
      wasBusy.current = false;
      savedAt.current = Date.now();
    }
    const recent =
      savedAt.current !== undefined && Date.now() - savedAt.current < SAVE_SETTLE_MS;
    if (changes === 0 && recent) {
      savedAt.current = undefined;
      setShown(true);
    } else if (changes > 0 && !recent) {
      savedAt.current = undefined;
      setShown(false);
    }
  }, [changes, busy]);
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(false), SAVED_MS);
    return () => clearTimeout(t);
  }, [shown]);
  return shown;
}

/** The bar of an edit screen: status, Cancel, Save, and the leave guard. One per screen (UX-71). */
export function EditBar({
  changes,
  onSave,
  onCancel,
  busy = false,
  blocked = false,
  why,
  status,
  submit = true,
  saveLabel = 'Save',
  busyLabel = 'Saving',
  holdReason,
  confirm,
}: EditBarProps) {
  const clean = changes === 0;
  const justSaved = useJustSaved(changes, busy);
  const shownStatus =
    status ??
    unsavedStatus(changes) ??
    (justSaved ? <span role="status">{EDIT_WORDS.saved}</span> : undefined);
  const reason = blocked ? why : (holdReason ?? EDIT_WORDS.saveReason);
  return (
    <>
      <LeaveGuard when={changes > 0 && !busy} />
      <ActionBar
        status={
          confirm ? (
            <>
              {shownStatus ? <span>{shownStatus}</span> : null}
              {confirm}
            </>
          ) : (
            shownStatus
          )
        }
        secondary={
          <Button
            onPress={onCancel}
            // CRSP412 (UX-38: a wait is said once): Save's reason already says nothing has changed, so Cancel
            // carries none; two lines of the same words took a fifth of a phone screen.
            disabled={clean || busy}
          >
            Cancel
          </Button>
        }
        primary={
          <Button
            kind="primary"
            submit={submit}
            onPress={submit ? undefined : onSave}
            busy={busy}
            busyLabel={busyLabel}
            disabled={clean || blocked || Boolean(holdReason)}
            reason={reason}
            reasonQuiet={!blocked && !holdReason}
          >
            {saveLabel}
          </Button>
        }
      />
    </>
  );
}
