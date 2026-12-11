// One setting alone (owner decision of 04 Dec 2026, UX-114): the sections of a setting register what they changed
// here, and the one action bar of its page says nothing until a change, then Unsaved change / Saving / Saved, with Cancel
// (Back to Settings after a save) and one Save. A section that is not saving (Add channel, Back up now) keeps a
// normal button inside its own section.
import { ActionBar, Button, Message, Stack } from '@snap/ui';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';

export interface SettingPart {
  /** How many things the person changed in this section; 0 when clean. */
  changes: number;
  /** Saves the section. True when it saved; false when it did not (the section shows why itself). */
  save: () => Promise<boolean>;
  /** Puts the section back to what is saved. */
  reset: () => void;
  /** Why this section cannot be saved by this person (a role), if so. */
  blocked?: string | undefined;
}

type Register = (id: string, part: SettingPart | null) => void;
const Registry = createContext<Register | undefined>(undefined);

/** A section of a setting's page hands over its state; the page's bar does the saving. */
export function useSettingPart(id: string, part: SettingPart): void {
  const register = useContext(Registry);
  useEffect(() => {
    register?.(id, part);
  });
  useEffect(() => () => register?.(id, null), [register, id]);
}

/** The name the sections used while Settings was tabs; the same hook. */
export const useTabPart = useSettingPart;

/** The words of the bar, from content.md "Settings rows words, One setting's own page". */
export const SETTING_BAR_WORDS = {
  nothing: '',
  unsaved: 'Unsaved change',
  saving: 'Saving',
  saved: 'Saved',
  cancel: 'Cancel',
  back: 'Back to Settings',
  save: 'Save',
} as const;

export function SettingHost({
  nowLine,
  onSaved,
  children,
}: {
  /** What the list now says for this setting (the line after "The list now says"). */
  nowLine: string;
  /** Called after every part saved, so the list value reloads. */
  onSaved: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const parts = useRef(new Map<string, SettingPart>());
  const [, bump] = useState(0);
  const [phase, setPhase] = useState<'edit' | 'saving' | 'saved'>('edit');
  const register = useCallback<Register>((id, part) => {
    const before = parts.current.get(id);
    if (part) parts.current.set(id, part);
    else parts.current.delete(id);
    if (before?.changes !== part?.changes || before?.blocked !== part?.blocked)
      bump((n) => n + 1);
  }, []);
  const dirty = [...parts.current.values()].filter((p) => p.changes > 0);
  const total = dirty.reduce((n, p) => n + p.changes, 0);
  const blocked = dirty.find((p) => p.blocked)?.blocked;
  const saveAll = async () => {
    if (phase === 'saving' || total === 0 || blocked) return;
    setPhase('saving');
    let ok = true;
    for (const p of [...parts.current.values()]) {
      if (p.changes === 0) continue;
      if (!(await p.save())) {
        ok = false;
        break;
      }
    }
    setPhase(ok ? 'saved' : 'edit');
    if (ok) onSaved();
  };
  const status =
    phase === 'saving'
      ? SETTING_BAR_WORDS.saving
      : total > 0
        ? SETTING_BAR_WORDS.unsaved
        : phase === 'saved'
          ? SETTING_BAR_WORDS.saved
          : SETTING_BAR_WORDS.nothing;
  return (
    <Registry.Provider value={register}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void saveAll();
        }}
      >
        <Stack gap="section">
          {children}
          {phase === 'saved' && total === 0 ? (
            <Message tone="done">Saved. The list now says: {nowLine}.</Message>
          ) : null}
          <ActionBar
            status={status}
            secondary={
              <Button
                onPress={() => {
                  if (phase === 'saved' && total === 0) void navigate('/settings');
                  else if (total === 0) void navigate('/settings');
                  else parts.current.forEach((p) => p.reset());
                }}
              >
                {phase === 'saved' && total === 0
                  ? SETTING_BAR_WORDS.back
                  : SETTING_BAR_WORDS.cancel}
              </Button>
            }
            primary={
              <Button
                kind="primary"
                submit
                busy={phase === 'saving'}
                busyLabel={SETTING_BAR_WORDS.saving}
                disabled={total === 0 || Boolean(blocked)}
                reason={blocked}
                reasonQuiet
              >
                {SETTING_BAR_WORDS.save}
              </Button>
            }
          />
        </Stack>
      </form>
    </Registry.Provider>
  );
}
