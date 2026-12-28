// LOOK417 (D780, D781, F5, F6): what was Review is facts inside the sign-in (or open) step: what the machine runs, how it joins
// and what crsp does with admin rights. There is no question here: crsp decides what the machine runs and places it.
import { BulletList, Facts, Pane, Stack, Text } from '@crsp/ui';
import type { JoinPlan, OsName } from './addApi';
import { JOIN_WORDS as W, OS_NAMES } from './joinWords';

export function JoinReview({
  name,
  address,
  os,
  arch,
  way,
  plan,
}: {
  name: string;
  address: string | undefined;
  os: OsName;
  arch: string;
  way: string;
  plan: JoinPlan | undefined;
}) {
  return (
    <Stack>
      <Facts
        items={[
          {
            name: W.reviewMachine,
            value: address && address !== name ? `${name}, ${address}` : name,
          },
          {
            name: W.reviewSystem,
            value: `${OS_NAMES[os]} ${arch === 'arm64' ? 'arm64' : 'x64'}`,
          },
          { name: W.reviewRuns, value: W.runsOf(os) },
          { name: W.reviewHow, value: way },
        ]}
      />
      {plan ? (
        <Pane title={W.reviewActions}>
          <BulletList
            items={[...plan.actions, ...(os === 'macos' ? [] : [W.actionDocker(os)])]}
            label={W.reviewActions}
          />
        </Pane>
      ) : null}
      <Text>{W.leaves(name)}</Text>
    </Stack>
  );
}
