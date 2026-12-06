// A repository's fallback mode (LOOK189, prototype RepoSetupScreen "Cloud overflow"; Q-S2: the console words stay): where its jobs go now and why,
// and the setting "When no crsp machine can take these jobs", one pane of the repository page. The fields stay the
// page form's own (fallback.tsx); this pane only frames them and says the state in words (CORE-5).
import { Pane, Stack } from '@crsp/ui';
import { HostedFields, type HostedState } from './fallback';
import type { Repository } from './plans';

/** The one line the fold shows while closed. */
export function cloudSummary(r: Repository): string {
  if (!r.pool_on) return 'The pool is off for this repository.';
  return r.policy.hosted_fallback
    ? 'Runs on GitHub-hosted runners when no crsp machine is up.'
    : 'Waits for a crsp machine.';
}

export function RepoCloud({
  r,
  value,
  onChange,
}: {
  r: Repository;
  value: HostedState;
  onChange: (next: HostedState) => void;
}) {
  return (
    <Pane title="Hosted fallback" id="hosted-fallback">
      <Stack>
        <HostedFields r={r} value={value} onChange={onChange} />
      </Stack>
    </Pane>
  );
}
