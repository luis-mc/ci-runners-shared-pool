// LOOK233: the facts of how the jobs of a repository are routed, kept from the old State grid (where the jobs go and
// why, the runner type, the webhook, the hosted minutes, the variables). The prototype's Rules tab has no such pane;
// the console reads these from the controller, so they stay here, in the Rules tab.
import { FactGrid, Pane, Status } from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { WhereJobsGo as RoutingStatus, routingWhy } from '../../../repositories/fallback';
import {
  needVariables,
  poolOffWhy,
  variableStatus,
} from '../../../repositories/Repositories';
import { runnerKindText } from '../../../repositories/runnerKinds';
import { DeliveryWhen, learnedBy } from '../../../repositories/webhookHealth';
import { REPO_PAGE as W } from './repoPageWords';

type Repository = Schemas['Repository'];

export function RepositoryRouting({
  r,
  needs,
}: {
  r: Repository;
  needs: Schemas['RepositoryNeeds'] | undefined;
}) {
  const managed = new Set<string>(r.variables.map((x) => x.name));
  const vs = variableStatus(r, needs);
  const named = needVariables(needs).filter((x) => !managed.has(x.name));
  return (
    <Pane title={W.routingTitle}>
      <FactGrid
        items={[
          ...(poolOffWhy(r) ? [{ name: 'Why it is off', value: poolOffWhy(r) }] : []),
          { name: 'Variables', value: <Status kind={vs.kind} word={vs.word} /> },
          { name: 'Jobs go to', value: <RoutingStatus r={r} /> },
          { name: 'Runner type', value: runnerKindText(r.policy) },
          { name: 'Why', value: routingWhy(r) },
          ...(r.pool_on
            ? [
                { name: 'Last webhook delivery', value: <DeliveryWhen r={r} /> },
                { name: 'Jobs are learned by', value: learnedBy(r) },
              ]
            : []),
          ...(r.routing && r.policy.hosted_fallback
            ? [
                {
                  name: 'Hosted minutes this month',
                  value: String(r.routing.used_minutes),
                },
              ]
            : []),
          ...r.variables.map((x) => ({
            name: x.name,
            value: x.status.replace('_', ' '),
          })),
          ...named.map((x) => ({ name: x.name, value: x.wrong ? 'wrong' : 'ok' })),
        ]}
      />
    </Pane>
  );
}
