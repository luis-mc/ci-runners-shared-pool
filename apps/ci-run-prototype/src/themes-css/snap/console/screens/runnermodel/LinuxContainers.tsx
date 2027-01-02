// LOOK511 (owner 29 Dec; ported by CRSP859): the Linux container line of the Runners pane. A Linux container is one fresh container for each
// job, so there is no count to choose: the line is On or Off, the controller works out how many run at once from the machine's share and
// the job sizes (`at_once`, never worked out here), and a person who wants fewer lowers the limit in the fold "Advanced". Shared parts only
// (Switch, Disclosure, SelectField, TextLink, Text). Rules: UX-22 (a switch for on and off; here it edits the draft and is saved by Apply
// changes, like the other rows: see the note in design-system next-version CHANGES), UX-38 (a blocked action says why), UX-6 (no dead end:
// the reason has its link), UX-2, UX-17, CORE-3, CORE-4 (what you see is what it does), CORE-7. Words: `LINUX_WORDS`.
import { Disclosure, SelectField, Stack, Switch, Text, TextLink } from '@snap/ui';
import { machineSpotPath, machineTabPath } from '../crsp/common/paths';
import type { ProposalLine, RunnerProposalData } from './api';
import type { Draft } from './capacity';
import { LINUX_WORDS as L } from './words';

/** The line this screen draws in place of "How many" and "Size per job": the Linux container line. */
export const isLinuxContainer = (l: { id: string }): boolean =>
  l.id === 'linux-container';

/** How many typical jobs the share holds at once: a number the controller sends; 0 when it holds none. */
export const atOnceOf = (l: ProposalLine): number => l.at_once ?? 0;

/** The size of the typical Linux job the share is measured against (what crsp learned, else 2 CPUs and 4 GB). */
const typicalOf = (p: RunnerProposalData) =>
  p.learned.typical.linux ?? { cpus: 2, gb: 4 };

/** The "Containers" cell: the switch. It edits the draft; the controller refuses On when the share holds no job, so the switch says so first. */
export function LinuxSwitch({
  l,
  draft,
  locked = false,
  onChange,
}: {
  l: ProposalLine;
  draft: Draft;
  /** LOOK510: a removal goes; the switch cannot change until it ends. */
  locked?: boolean;
  onChange: (on: boolean) => void;
}) {
  const on = (draft[l.id]?.count ?? 0) > 0;
  return (
    <Switch
      label={L.switchLabel}
      on={on}
      busy={locked}
      disabledReason={!on && atOnceOf(l) < 1 ? L.tooSmallShort : undefined}
      onChange={onChange}
    />
  );
}

/** The "Size per job" cell: nothing to choose, so a plain line. */
export const LinuxSizeCell = () => <Text tone="muted">{L.sizeCell}</Text>;

/** Under the table: what On means and works out to, the fold "Advanced" with the limit, and the reasons a line cannot be turned on. */
export function LinuxBlock({
  line,
  p,
  draft,
  locked = false,
  onLimit,
}: {
  line: ProposalLine;
  p: RunnerProposalData;
  draft: Draft;
  locked?: boolean;
  onLimit: (most: number | null) => void;
}) {
  const t = typicalOf(p);
  // Docker (or WSL 2) is missing: the line is not in the table, so its switch is drawn here, disabled, with the reason and the way out.
  if (!line.available) {
    return (
      <Stack>
        <Switch
          label={L.switchLabel}
          on={false}
          onChange={() => undefined}
          disabledReason={L.missingShort}
        />
        <Text tone="muted">
          {L.missingReason(line.why)}{' '}
          <TextLink to={machineTabPath(p.machine_id, 'components')}>{L.setUp}</TextLink>
        </Text>
      </Stack>
    );
  }
  const auto = atOnceOf(line);
  const count = draft[line.id]?.count ?? 0;
  const on = count > 0;
  const lowered = on && count < auto ? count : undefined;
  if (auto < 1) {
    return (
      <Text tone="muted">
        {L.tooSmall(p.budget.cpus, p.budget.memory_gb, t.cpus, t.gb)}{' '}
        <TextLink to={machineSpotPath(p.machine_id, 'share')}>{L.tooSmallFix}</TextLink>
      </Text>
    );
  }
  const choices = [
    { value: '', label: L.capAuto },
    ...Array.from({ length: auto - 1 }, (_, i) => ({
      value: String(i + 1),
      label: L.capOption(i + 1),
    })),
  ];
  return (
    <Stack>
      <Text>
        {on
          ? lowered
            ? L.upToLowered(lowered, auto, p.budget.cpus, p.budget.memory_gb)
            : L.upTo(auto, p.budget.cpus, p.budget.memory_gb, t.cpus, t.gb)
          : L.offMeans}
      </Text>
      {on ? <Text tone="muted">{L.onMeans}</Text> : null}
      {on && auto > 1 ? (
        <Disclosure summary={L.advanced}>
          <SelectField
            label={L.capLabel}
            value={lowered ? String(lowered) : ''}
            choices={choices}
            disabled={locked}
            help={L.capHelp}
            onChange={(v) => onLimit(v === '' ? null : Number(v))}
          />
        </Disclosure>
      ) : null}
    </Stack>
  );
}
