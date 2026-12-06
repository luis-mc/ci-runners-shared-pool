// The "I'll do it myself" fold of a Doctor problem (LOOK171): the steps per system from `finding.manual[]`, shown by the
// shared ManualSteps part; a finding without them shows its fix text and command. The fold is closed when crsp can fix
// the problem and open first when it cannot (ProblemRow decides). "I did this, check again" runs the scoped check.
import { ManualSteps, Text, type ManualOs, type OsId } from '@crsp/ui';
import type { ReactNode } from 'react';
import type { Finding } from './fixClient';

export const MANUAL_SUMMARY = "I'll do it myself";
export const CHECK_AGAIN = 'I did this, check again';

/** The steps of a finding per system, in the shape the shared part takes; `commands` become the line to copy. */
export function manualBody(f: Finding): Partial<Record<OsId, ManualOs>> {
  const body: Partial<Record<OsId, ManualOs>> = {};
  for (const m of f.manual ?? []) {
    body[m.os] = {
      steps: m.steps,
      code: m.commands.length > 0 ? m.commands.join('\n') : undefined,
    };
  }
  return body;
}

/** What goes inside the fold, or undefined when the finding has nothing to do by hand. */
export function manualContent(f: Finding): ReactNode | undefined {
  const body = manualBody(f);
  if (Object.keys(body).length > 0)
    return <ManualSteps title={f.fix.text || f.title} body={body} />;
  if (f.fix.text)
    return (
      <>
        <Text>{f.fix.text}</Text>
      </>
    );
  return undefined;
}

/** The scope of "I did this, check again": the one check, on the machine when the subject is one. */
export function checkScope(f: Finding): { machines?: string[]; checks: string[] } {
  return f.subject.kind === 'machine'
    ? { machines: [f.subject.id], checks: [f.check] }
    : { checks: [f.check] };
}
