// Component 113: inline confirm (LOOK127, UX-115; amends UX-9 and UX-62 for a bulk removal). A pane in the page that
// lists every item to remove, grouped (by machine), and asks once. After the yes, each item shows its own state
// (queued, removing, removed) and one bar and one line say how far it is. The yes button says it is busy and the
// Cancel is off while it runs. All words come from the page (content.md); the part draws and locks.
import { Button } from './Button';
import { PaneColumns } from './PaneColumns';
import { Pane } from './Pane';
import { Progress } from './Progress';
import { Status, type StatusKind } from './Status';

export interface ConfirmItem {
  key: string;
  /** The thing to remove, drawn as code. */
  name: string;
  /** What it is, said before the run (`service`, `folder`). */
  kind: string;
}
export interface ConfirmGroup {
  name: string;
  items: readonly ConfirmItem[];
}

export interface ConfirmWords {
  /** The pane title before the yes and while it runs. */
  title: string;
  runningTitle: string;
  /** The lead sentence: what the items are and what removing frees. */
  lead: string;
  /** The line under the list before the yes, and the line while it runs (`3 of 9 removed.`). */
  note: string;
  runningNote: string;
  confirm: string;
  /** The yes while it runs (`Removing 3 of 9`). */
  busyLabel: string;
  cancel: string;
  /** The accessible name of the bar (`3 of 9 removed`). */
  progressLabel: string;
  /** The states an item shows while it runs. */
  states: { removed: string; removing: string; queued: string };
}

export function InlineConfirm({
  groups,
  phase,
  done,
  words,
  onConfirm,
  onCancel,
}: {
  groups: readonly ConfirmGroup[];
  /** `confirm` waits for the yes; `running` is removing, `done` items are finished. */
  phase: 'confirm' | 'running';
  done: number;
  words: ConfirmWords;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const running = phase === 'running';
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  let index = -1;
  return (
    <Pane title={running ? words.runningTitle : words.title} tone="needs">
      <p className="ds-fold-line">{words.lead}</p>
      <PaneColumns columns={3}>
        {groups.map((g) => (
          <div key={g.name}>
            <b>{g.name}</b>
            <ul className="ds-plain-list">
              {g.items.map((it) => {
                index += 1;
                const kind: StatusKind = !running
                  ? 'off'
                  : index < done
                    ? 'ok'
                    : index === done
                      ? 'waiting'
                      : 'off';
                const word = !running
                  ? it.kind
                  : index < done
                    ? words.states.removed
                    : index === done
                      ? words.states.removing
                      : words.states.queued;
                return (
                  <li key={it.key}>
                    <Status kind={kind} word={word} /> <code>{it.name}</code>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </PaneColumns>
      {running ? <Progress label={words.progressLabel} value={done} max={total} /> : null}
      <p className="ds-fold-line" role="status">
        {running ? words.runningNote : words.note}
      </p>
      <div className="ds-row__actions">
        <Button
          kind="danger"
          busy={running}
          busyLabel={words.busyLabel}
          onPress={onConfirm}
        >
          {words.confirm}
        </Button>
        <Button disabled={running} onPress={onCancel}>
          {words.cancel}
        </Button>
      </div>
    </Pane>
  );
}
