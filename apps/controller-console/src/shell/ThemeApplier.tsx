// Applies the saved look once signed in (UX-60, CRSP469). It sits in the shell, not in Settings, so the first
// JavaScript does not carry the Settings screen (web-console R6.14). The record is read and written in
// `lookPreferences.ts`; this part shows the mirrored look at once, loads the server record, and shows the shared
// failure notice when a save did not go through.
import { Message } from '@crsp/ui';
import { useEffect } from 'react';
import { useClient } from '../api/api';
import { loadLook, showMirroredLook, useLookSaveError } from './lookPreferences';

/** Loads the user's look once signed in and applies it (UX-60). */
export function ThemeApplier() {
  const client = useClient();
  const failed = useLookSaveError();
  useEffect(() => {
    showMirroredLook();
    let on = true;
    void loadLook(client, () => on);
    return () => {
      on = false;
    };
  }, [client]);
  return failed ? (
    <Message tone="problem" dismissible={false}>
      Could not save your look. {failed}
    </Message>
  ) : null;
}
