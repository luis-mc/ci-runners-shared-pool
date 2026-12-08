// The settings of the list that hold one value (LOOK130): a number, a choice or a switch, read and saved through the
// API that already owns it. Each hands its change to the page's one Save (UX-114). The words are those of content.md
// "Settings rows words"; the field parts are the shared ones.
import { ChoiceField, CheckRow, NumberField, Message, Stack } from '@crsp/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { useSettingPart } from './SettingHost';

export type FieldDef =
  | { t: 'number'; unit: string; min: number; max: number }
  | {
      t: 'choice';
      options: readonly { value: string; label: string; description?: string }[];
    }
  | { t: 'switch'; on: string; off: string };

export const outOfRange = (f: { min: number; max: number; unit: string }) =>
  `Use a value from ${f.min} to ${f.max} ${f.unit}.`;

/** The form of one value: loads what is saved, edits a draft, saves through `write`. */
function ValueForm({
  id,
  label,
  field,
  saved,
  write,
  onSaved,
  role = 'admin',
}: {
  id: string;
  label: string;
  field: FieldDef;
  saved: string;
  write: (value: string) => Promise<void>;
  onSaved: () => void;
  role?: 'admin' | 'owner';
}) {
  const session = useSession();
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState('');
  const changed = draft !== saved;
  const save = useCommand(async () => {
    if (field.t === 'number') {
      const n = Number(draft);
      if (!Number.isInteger(n) || n < field.min || n > field.max) {
        setError(outOfRange(field));
        return false;
      }
    }
    setError('');
    await write(draft);
    onSaved();
    return true;
  });
  useSettingPart(id, {
    changes: changed ? 1 : 0,
    save: async () => (await save.run()) === true,
    reset: () => {
      setDraft(saved);
      setError('');
      save.clear();
    },
    blocked: session.can(role) ? undefined : session.whyNot(role),
  });
  const edit = (v: string) => {
    setDraft(v);
    setError('');
  };
  return (
    <Stack>
      {field.t === 'number' ? (
        <NumberField
          label={label}
          value={Number(draft)}
          unit={field.unit === '%' ? '%' : ` ${field.unit}`}
          min={field.min}
          max={field.max}
          changed={changed}
          error={error || undefined}
          onChange={(n) => edit(String(n))}
          help={`From ${field.min} to ${field.max} ${field.unit}.`}
        />
      ) : null}
      {field.t === 'choice' ? (
        <ChoiceField
          label={label}
          value={draft}
          changed={changed}
          choices={field.options.map((o) => ({ ...o }))}
          onChange={edit}
        />
      ) : null}
      {field.t === 'switch' ? (
        <CheckRow
          label={draft === 'on' ? field.on : field.off}
          checked={draft === 'on'}
          changed={changed}
          onChange={(on) => edit(on ? 'on' : 'off')}
          help="Takes effect when you press Save."
        />
      ) : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
    </Stack>
  );
}

type Queue = Schemas['QueueSettings'];

/** The three ways of the queue order. Shortest first is offered only when the controller serves it. */
export const queueChoiceOf = (q: Pick<Queue, 'order' | 'fair_share'>): string =>
  q.order.includes('shortest_first') ? 'short' : q.fair_share ? 'fair' : 'oldest';

export function queueBodyOf(choice: string): Pick<Queue, 'order' | 'fair_share'> {
  if (choice === 'short')
    return {
      order: ['priority', 'event_class', 'shortest_first', 'queued_at'],
      fair_share: false,
    };
  if (choice === 'fair')
    return {
      order: ['priority', 'event_class', 'fair_share', 'queued_at'],
      fair_share: true,
    };
  return { order: ['priority', 'event_class', 'queued_at'], fair_share: false };
}

/** Keep job history, Log retention: one retention number each (`settings`). */
export function RetentionSetting({
  which,
  onSaved,
}: {
  which: 'history' | 'logs';
  onSaved: () => void;
}) {
  const client = useClient();
  const { result, reload } = useLoad(() => unwrap(client.GET('/api/v1/settings')), []);
  const key = which === 'history' ? 'retention_job_history_days' : 'retention_logs_days';
  const field: FieldDef =
    which === 'history'
      ? { t: 'number', unit: 'days', min: 7, max: 400 }
      : { t: 'number', unit: 'days', min: 1, max: 90 };
  return (
    <Load result={result} what="retention" reload={reload}>
      {(s) => (
        <ValueForm
          key={String(s[key])}
          id={`retention-${which}`}
          label={which === 'history' ? 'Keep job history' : 'Log retention'}
          field={field}
          saved={String(s[key] ?? (which === 'history' ? 90 : 14))}
          role="owner"
          write={async (v) => {
            await unwrap(
              client.PATCH('/api/v1/settings', { body: { [key]: Number(v) } }),
            );
          }}
          onSaved={() => {
            reload();
            onSaved();
          }}
        />
      )}
    </Load>
  );
}

/** The list's value of Update window: the controller's one choice (LOOK136), night (any window), idle or manual. */
export function updateChoiceOf(s: {
  policy: string;
  choice?: string | undefined;
  window?: { start: string; end: string } | null;
}): string {
  if (s.choice) return s.choice;
  if (s.policy === 'ask_first') return 'manual';
  if (!s.window) return 'idle';
  return 'night';
}
