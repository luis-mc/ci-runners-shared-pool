// LOOK417 (D780, D781, F5, F6): what was Review is facts inside the sign-in (or open) step: what the machine runs, how it joins
// and what crsp does with admin rights.
// LOOK508 (RES26, owner 25 Dec): the one question is the runner count of a Windows or macOS machine, prefilled with crsp's estimate; a Linux
// machine has none (fresh containers). The answer is made after Check, and Done lists what was made.
import { BulletList, Facts, Pane, SelectField, Stack, Text } from '@crsp/ui';
import type { JoinPlan, OsName } from './addApi';
import { JOIN_WORDS as W, OS_NAMES } from './joinWords';
import { HOLD, SIZES } from '../runnermodel/capacity';
import { PROPOSAL_WORDS as PW, type SizeName } from '../runnermodel/words';

/** What the person answers at Review: how many kept runners a Windows or macOS machine gets, and their size. */
export interface KeptAnswer {
  count: number;
  size: SizeName;
}

/** crsp's estimate before the machine has been measured (the real fit is checked when it has joined). */
export const keptEstimate = (os: OsName): KeptAnswer =>
  os === 'windows' ? { count: 2, size: 'medium' } : { count: 1, size: 'medium' };

export function JoinReview({
  name,
  address,
  os,
  arch,
  way,
  plan,
  kept,
  onKept,
}: {
  name: string;
  address: string | undefined;
  os: OsName;
  arch: string;
  way: string;
  plan: JoinPlan | undefined;
  kept: KeptAnswer;
  onKept: (next: KeptAnswer) => void;
}) {
  const estimate = keptEstimate(os);
  const system = OS_NAMES[os];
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
      <Pane title={PW.reviewTitle}>
        <Stack>
          {os === 'linux' ? (
            <Text>{PW.reviewLinux}</Text>
          ) : (
            <>
              <SelectField
                label={PW.reviewKept(system)}
                help={PW.reviewKeptHelp(estimate.count)}
                value={String(kept.count)}
                choices={Array.from({ length: (os === 'macos' ? 1 : 4) + 1 }, (_, n) => ({
                  value: String(n),
                  label: n === 0 ? PW.reviewNone : String(n),
                }))}
                onChange={(v) => onKept({ ...kept, count: Number(v) })}
              />
              {kept.count > 0 ? (
                <SelectField
                  label={PW.reviewSize}
                  value={kept.size}
                  choices={SIZES.map((z) => ({
                    value: z,
                    label: PW.sizeOption(HOLD[z].name, HOLD[z].cpus),
                  }))}
                  onChange={(v) => onKept({ ...kept, size: v as SizeName })}
                />
              ) : null}
              {os === 'windows' ? <Text>{PW.reviewLinux}</Text> : null}
              <Text tone="muted">{PW.reviewLater}</Text>
            </>
          )}
        </Stack>
      </Pane>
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
