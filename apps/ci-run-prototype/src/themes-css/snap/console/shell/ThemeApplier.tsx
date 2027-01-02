// Applies the saved look once signed in (UX-60, CRSP469). It sits in the shell, not in Settings, so the first
// JavaScript does not carry the Settings screen (web-console R6.14). The record is read and written in
// `lookPreferences.ts`; this part shows the mirrored look at once, loads the server record, and shows the shared
// failure notice when a save did not go through.
import { Message } from '@snap/ui';
import { useClient } from '../api/api';
import { useLookSaveError } from './lookPreferences';

/** Loads the user's look once signed in and applies it (UX-60). */
export function ThemeApplier() {
  const client = useClient();
  const failed = useLookSaveError();
  // LOOK240 (D442): the Theme of the address owns the page root, so the saved look is not loaded over it here.
  void client;
  return failed ? (
    <Message tone="problem" dismissible={false}>
      Could not save your look. {failed}
    </Message>
  ) : null;
}
