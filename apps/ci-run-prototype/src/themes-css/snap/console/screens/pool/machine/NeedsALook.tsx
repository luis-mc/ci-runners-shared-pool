// LOOK177: "Needs a look": what is wrong with this machine, one row each, with a link to Doctor (prototype
// `ProblemsPane`). Nothing wrong reads one sentence.
import { Pane, ProblemRow, Text, formatAgo, useNow } from '@snap/ui';
import type { Schemas } from '../../../api/api';
import { issuesOf } from './machineView';

export function NeedsALook({
  m,
  health,
}: {
  m: Schemas['Machine'];
  health: Schemas['MachineHealth'] | undefined;
}) {
  const now = useNow();
  const issues = issuesOf(m, health, (iso) => formatAgo(iso, now));
  return (
    <Pane
      title="Needs a look"
      count={issues.length}
      tone={issues.length ? 'problem' : undefined}
    >
      {issues.length === 0 ? (
        <Text>Nothing on {m.name} needs a look.</Text>
      ) : (
        <ul className="ds-plain-list">
          {issues.map((i) => (
            <ProblemRow
              key={i.key}
              kind={i.kind}
              word={i.word}
              title={i.title}
              detail={i.detail}
              link={{ to: '/doctor', label: 'See it in Doctor' }}
            />
          ))}
        </ul>
      )}
    </Pane>
  );
}
