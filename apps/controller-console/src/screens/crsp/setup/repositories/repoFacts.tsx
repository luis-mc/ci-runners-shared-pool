// The facts of a repository (LOOK397 Overview): where its jobs go and why, the variables, the last webhook delivery and how
// jobs are learned, then each variable crsp manages. The Overview draws them in one fact grid.
import { Status } from '@crsp/ui';
import type { ReactNode } from 'react';
import { routingWhy, WhereJobsGo } from '../../../repositories/fallback';
import type { RepositoryNeeds } from '../../../repositories/needs';
import { needVariables, variableStatus } from '../../../repositories/Repositories';
import type { Repository } from '../../../repositories/plans';
import { DeliveryWhen, learnedBy } from '../../../repositories/webhookHealth';

export function repoFacts(
  r: Repository,
  needs: RepositoryNeeds | undefined,
): { name: string; value: ReactNode }[] {
  const vs = variableStatus(r, needs);
  const managed = new Set<string>(r.variables.map((x) => x.name));
  const named = needVariables(needs).filter((x) => !managed.has(x.name));
  return [
    { name: 'Jobs go to', value: <WhereJobsGo r={r} /> },
    { name: 'Why', value: routingWhy(r) },
    { name: 'Variables', value: <Status kind={vs.kind} word={vs.word} /> },
    ...(r.pool_on
      ? [
          { name: 'Last webhook delivery', value: <DeliveryWhen r={r} /> },
          { name: 'Jobs are learned by', value: learnedBy(r) },
        ]
      : []),
    ...r.variables.map((x) => ({ name: x.name, value: x.status.replace('_', ' ') })),
    ...named.map((x) => ({ name: x.name, value: x.wrong ? 'wrong' : 'ok' })),
  ];
}
