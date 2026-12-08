// LOOK177: "Runners", folded: the runners of this machine as lines, identical runners grouped (Q-M4, with a link
// to Setup where they are managed).
import { RUNNERS_PATH } from '../../crsp/common/paths';
import { Pane, Stack, Strong, Text, TextLink } from '@crsp/ui';
import type { Schemas } from '../../../api/api';
import { runnerLines, runnersSummary } from './machineView';

export function RunnerLines({
  m,
  runners,
}: {
  m: Schemas['Machine'];
  runners: readonly Schemas['Runner'][];
}) {
  const lines = runnerLines(runners);
  return (
    <Pane
      title="Runners"
      count={runners.length}
      fold={{ summary: runnersSummary(m, runners) }}
    >
      <Stack gap="tight">
        {lines.length === 0 ? (
          <Text tone="muted">No runner is on this machine.</Text>
        ) : (
          <ul className="ds-plain-list">
            {lines.map((l) => (
              <li key={l.key}>
                {l.count > 1 ? <Strong>{l.count} runners </Strong> : null}
                {l.text}
              </li>
            ))}
          </ul>
        )}
        <Text>
          <TextLink to={RUNNERS_PATH}>Manage runners</TextLink>
        </Text>
      </Stack>
    </Pane>
  );
}
