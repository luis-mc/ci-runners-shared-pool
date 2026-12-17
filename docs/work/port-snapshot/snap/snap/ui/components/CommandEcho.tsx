// Component 102: the command echo. The `crsp` command that does what a pane shows, as one muted mono line with
// Copy, so a user can copy it. A press copies and says `Copied`. The block form stays component 39 (`CodeBlock`).
import { useEffect, useState } from 'react';
import { Button } from './Button';

export interface CommandEchoProps {
  /** The command, without the prompt glyph: `crsp pool status`. */
  cli: string;
  /** What the command does, for the screen reader. */
  label: string;
  words?: { copy: string; copied: string } | undefined;
}

export const DEFAULT_COMMAND_ECHO_WORDS = { copy: 'Copy', copied: 'Copied' };

export function CommandEcho({ cli, label, words }: CommandEchoProps) {
  const w = { ...DEFAULT_COMMAND_ECHO_WORDS, ...words };
  const [done, setDone] = useState(false);
  // The word goes back to Copy when the command changes: it was copied for the old one.
  useEffect(() => setDone(false), [cli]);
  return (
    <span className="ds-cmdecho" role="group" aria-label={label} data-layout-group>
      <code className="ds-cmdecho__line">
        <span aria-hidden="true">❯</span> {cli}
      </code>
      <Button
        onPress={() => {
          void navigator.clipboard
            ?.writeText(cli)
            .then(() => setDone(true))
            .catch(() => setDone(false));
        }}
      >
        {done ? w.copied : w.copy}
      </Button>
    </span>
  );
}
