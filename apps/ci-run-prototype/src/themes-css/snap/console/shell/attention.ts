// CRSP509: what needs the owner, in the words of the approved Mission Control prototype's status banner, built only
// from data the console already reads (the machine list and the live overview's queue). A layout that draws a banner
// of its own (Mission Control) shows it; the Terminal frame ignores it, so nothing changes there.
import { formatDateTime, type FrameAttention } from '@snap/ui';
import type { Schemas } from '../api/api';
import { REPOSITORIES_PATH, machinePath } from '../screens/crsp/common/paths';

type Machine = Schemas['Machine'];
type Job = Schemas['Job'];

export const ATTENTION_WORDS = {
  problem: 'Problem',
  needsYou: 'Needs you',
  open: 'Open',
  offline: (name: string, since: string) =>
    `${name} is offline since ${since}. Open it to bring it back.`,
  labels: (repository: string, labels: string) =>
    `${repository} waits for a runner with the label ${labels}. Open the repository to fix its runs-on variable.`,
} as const;

/** A machine over its CPU budget: the load of its last sample is above the budget the owner set. */
function overBudget(m: Machine): boolean {
  const pct = m.load?.cpu_known ? m.load.cpu_pct : undefined;
  const budget = m.settings?.budget_cpu_pct;
  return pct !== undefined && budget !== undefined && m.online && pct > budget;
}

/**
 * The banner's items, the most urgent first: each offline machine (since its last contact), then each repository
 * whose queued jobs wait because no runner has their labels. The tone is `problem` while a machine is over its load
 * budget, else `needs-you`. `undefined` when nothing needs the owner.
 */
export function attentionOf(
  machines: readonly Machine[],
  queued: readonly Job[],
): FrameAttention | undefined {
  const items: FrameAttention['items'][number][] = [];
  for (const m of machines)
    if (!m.online && m.last_seen_at)
      items.push({
        id: `offline:${m.id}`,
        text: ATTENTION_WORDS.offline(m.name, formatDateTime(m.last_seen_at)),
        action: ATTENTION_WORDS.open,
        to: machinePath(m.id),
      });
  const seen = new Set<string>();
  for (const j of queued) {
    if (j.wait_reason !== 'no_runner_with_labels' || seen.has(j.repository)) continue;
    seen.add(j.repository);
    items.push({
      id: `labels:${j.repository}`,
      text: ATTENTION_WORDS.labels(j.repository, (j.labels ?? []).join(', ')),
      action: ATTENTION_WORDS.open,
      to: REPOSITORIES_PATH,
    });
  }
  if (items.length === 0) return undefined;
  const problem = machines.some(overBudget);
  return {
    tone: problem ? 'problem' : 'needs-you',
    word: problem ? ATTENTION_WORDS.problem : ATTENTION_WORDS.needsYou,
    items,
  };
}
