// Component 124: manual steps (LOOK149, prototype `doctor6.tsx` DockerSteps). The steps a person does by hand, per
// operating system: a Windows, macOS, Linux choice (the system of the machine; the page says which one it starts on),
// then the numbered steps and the line to copy for the chosen system. It goes inside the ProblemRow fold
// (component 114, "I'll do it myself"). The words come from the page; the part invents none.
import { useState } from 'react';
import { CodeBlock, Segmented } from './Controls';
import { Steps } from './Steps';

export type OsId = 'windows' | 'macos' | 'linux';
export const OS_OPTIONS: readonly { value: OsId; label: string }[] = [
  { value: 'windows', label: 'Windows' },
  { value: 'macos', label: 'macOS' },
  { value: 'linux', label: 'Linux' },
];

export interface ManualOs {
  steps: readonly string[];
  /** The line to copy, if the steps have one. */
  code?: string | undefined;
}

export function ManualSteps({
  title,
  body,
  defaultOs = 'windows',
  codeLabel = 'Command to copy',
}: {
  /** Names the list: `Start Docker by hand`. */
  title: string;
  /** The steps for each system; a system left out is not offered. */
  body: Partial<Record<OsId, ManualOs>>;
  /** The system the choice starts on: the one of the machine the problem is on. */
  defaultOs?: OsId | undefined;
  codeLabel?: string | undefined;
}) {
  const options = OS_OPTIONS.filter((o) => body[o.value]);
  const first = options.find((o) => o.value === defaultOs) ?? options[0];
  const [os, setOs] = useState<OsId | undefined>(first?.value);
  const chosen = os ? body[os] : undefined;
  if (!first || !os || !chosen) return null;
  return (
    <div className="ds-manual">
      <Segmented<OsId>
        label="System of the machine"
        allLabel={null}
        value={os}
        onChange={(v) => v && setOs(v)}
        options={options}
      />
      <Steps label={title} steps={chosen.steps} />
      {chosen.code ? <CodeBlock label={codeLabel} text={chosen.code} /> : null}
    </div>
  );
}
