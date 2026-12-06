// The one update line of the header (Q-N8, LOOK176): the version that runs and whether it is current, or the version that is
// ready and when it goes in. The link opens Settings > Updates, where the whole update lives. The banner below the
// header shows only a version that waits for a yes and a failed update.
import { TextLink } from '@crsp/ui';
import type { UpdateStatusV2 } from '../api/lifecycle';

export const UPDATE_LINE_WORDS = {
  upToDate: (v: string) => `v${v}, up to date.`,
  ready: (v: string) => `v${v} is ready.`,
  installsAt: (v: string, at: string) => `v${v} is ready, installs tonight ${at}.`,
  running: (v: string) => `Updating to v${v}.`,
  failed: (v: string) => `The update to v${v} did not finish.`,
  link: 'Updates',
} as const;

const RUNNING = new Set(['downloading', 'verifying', 'installing', 'testing']);
const FAILED = new Set(['rolled_back', 'refused', 'failed']);

/** The words of the line for a status. The window start is the time the update goes in when crsp installs at night. */
export function updateLineWords(s: UpdateStatusV2): string {
  const next = s.available ?? s.current;
  if (RUNNING.has(s.state)) return UPDATE_LINE_WORDS.running(next);
  if (FAILED.has(s.state)) return UPDATE_LINE_WORDS.failed(next);
  if ((s.state === 'available' || s.state === 'waiting_for_jobs') && s.available) {
    return s.policy === 'automatic_when_idle' && s.window
      ? UPDATE_LINE_WORDS.installsAt(s.available, s.window.start)
      : UPDATE_LINE_WORDS.ready(s.available);
  }
  return UPDATE_LINE_WORDS.upToDate(s.current);
}

export function UpdateLine({ status }: { status: UpdateStatusV2 | undefined }) {
  if (!status) return null;
  return (
    <>
      {updateLineWords(status)}{' '}
      <TextLink to="/settings/updates">{UPDATE_LINE_WORDS.link}</TextLink>
    </>
  );
}
