// LOOK397 (owner D726): the Policy tab of a repository page. Every setting is a shared setting row: the field with one line of
// when to change it, the default on the right, and Use the default when the value is not the default. The last frame points to the pool's Where jobs run tab. The form state lives in the page body (Repositories.tsx), so switching a tab loses nothing; the tab's own
// Save bar is drawn by the page.
import {
  CheckRow,
  ChoiceField,

  LinkButton,
  Message,
  NumberField,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  TextField,
  TextLink,
} from '@snap/ui';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';
import { MACHINES_PATH, WHERE_PATH } from '../crsp/common/paths';
import { RUNNER_WORDS } from '../crsp/setup/runners/words';
import { MODEL_WORDS } from '../runnermodel/words';
import { NO_CAPACITY } from './runnerKinds';
import type { Repository } from './plans';

/** What a repository starts with: the values of the policy a new repository gets. */
export const POLICY_DEFAULTS = {
  labels: 'self-hosted',
  groups: '',
  max: 6,
  priority: 10,
  forks: false,
  jobDb: false,
  caches: false,
} as const;

/** The policy form as the page body holds it. */
export interface PolicyForm {
  labels: string;
  setLabels: (v: string) => void;
  groups: string;
  setGroups: (v: string) => void;
  max: number;
  setMax: (v: number) => void;
  priority: number;
  setPriority: (v: number) => void;
  forks: boolean;
  setForks: (v: boolean) => void;
  jobDb: boolean;
  setJobDb: (v: boolean) => void;
  caches: boolean;
  setCaches: (v: boolean) => void;
  /** Which fields differ from what is saved. */
  diff: Record<'labels' | 'groups' | 'max' | 'priority' | 'forks' | 'jobDb' | 'caches', boolean>;
  /** Why a viewer cannot change anything (UX-38). */
  locked: string | undefined;
}

/** The names of the settings whose value is not the default, as the Overview counts them. */
export function changedFromDefault(f: Pick<PolicyForm, 'labels' | 'groups' | 'max' | 'priority' | 'forks' | 'jobDb' | 'caches'>): string[] {
  const out: string[] = [];
  const D = POLICY_DEFAULTS;
  if (f.labels.trim() !== D.labels) out.push('Labels');
  if (f.groups.trim() !== D.groups) out.push('Runner groups');
  if (f.max !== D.max) out.push('Maximum parallel jobs');
  if (f.priority !== D.priority) out.push('Priority');
  if (f.forks !== D.forks) out.push('Run jobs from public forks');
  if (f.jobDb !== D.jobDb) out.push('A database for each job');
  if (f.caches !== D.caches) out.push('Keep caches between jobs');
  return out;
}

export function PolicyTab({ r, f }: { r: Repository; f: PolicyForm }) {
  const D = POLICY_DEFAULTS;
  const yesNo = (v: boolean) => (v ? W.on : W.off);
  return (
    <Stack>
      <Pane title={W.policyRouting}>
        <SettingRows>
          <SettingRow
            follows
            name="Labels"
            scope={W.defaultScope}
            defaultText={D.labels}
            same={f.labels.trim() === D.labels}
            locked={f.locked}
            onUseDefault={() => f.setLabels(D.labels)}
            control={
              <TextField
                label="Labels"
                help={W.labelsHelp}
                value={f.labels}
                changed={f.diff.labels}
                onChange={f.setLabels}
                width="full"
              />
            }
          />
          <SettingRow
            follows
            name="Runner groups"
            scope={W.defaultScope}
            defaultText={W.none}
            same={f.groups.trim() === D.groups}
            locked={f.locked}
            onUseDefault={() => f.setGroups(D.groups)}
            control={
              <TextField
                label="Runner groups"
                optional
                help={W.groupsHelp}
                value={f.groups}
                changed={f.diff.groups}
                onChange={f.setGroups}
                width="full"
              />
            }
          />
          <SettingRow
            follows
            name="Maximum parallel jobs"
            scope={W.defaultScope}
            defaultText={String(D.max)}
            same={f.max === D.max}
            locked={f.locked}
            onUseDefault={() => f.setMax(D.max)}
            control={
              <NumberField
                label="Maximum parallel jobs"
                help={W.maxHelp}
                value={f.max}
                changed={f.diff.max}
                min={1}
                max={64}
                onChange={f.setMax}
              />
            }
          />
          <SettingRow
            follows
            name="Priority"
            scope={W.defaultScope}
            defaultText={String(D.priority)}
            same={f.priority === D.priority}
            locked={f.locked}
            onUseDefault={() => f.setPriority(D.priority)}
            control={
              <NumberField
                label="Priority"
                help={W.priorityHelp}
                value={f.priority}
                changed={f.diff.priority}
                min={0}
                max={100}
                onChange={f.setPriority}
              />
            }
          />
        </SettingRows>
        {r.pool_on && r.ephemeral_capacity === false ? (
          <Message
            tone="needs-you"
            action={<LinkButton to={MACHINES_PATH}>{RUNNER_WORDS.openMachines}</LinkButton>}
          >
            {NO_CAPACITY}
          </Message>
        ) : null}
      </Pane>

      <Pane title={W.policySafety}>
        <SettingRows>
          <SettingRow
            follows
            name="Run jobs from public forks"
            scope={W.defaultScope}
            defaultText={yesNo(D.forks)}
            same={f.forks === D.forks}
            locked={f.locked}
            onUseDefault={() => f.setForks(D.forks)}
            control={
              <CheckRow
                label="Run jobs from public forks"
                help={W.forksHelp}
                checked={f.forks}
                changed={f.diff.forks}
                onChange={f.setForks}
              />
            }
          />
        </SettingRows>
        {f.forks ? (
          <Message tone="needs-you">
            Jobs from public forks run code you did not write. Save asks once more before this takes effect.
          </Message>
        ) : null}
      </Pane>

      <Pane title={W.policyPerJob}>
        <SettingRows>
          <SettingRow
            follows
            name="A database for each job"
            scope={W.defaultScope}
            defaultText={yesNo(D.jobDb)}
            same={f.jobDb === D.jobDb}
            locked={f.locked}
            onUseDefault={() => f.setJobDb(D.jobDb)}
            control={
              <CheckRow
                label="A database for each job"
                help={W.dbHelp}
                checked={f.jobDb}
                changed={f.diff.jobDb}
                onChange={f.setJobDb}
              />
            }
          />
          {/* LOOK368 (D87, D88, D96): a private repository may keep its Linux caches between jobs (advanced opt-in, never
              preselected); a public one always gets a fresh container. */}
          {r.visibility === 'public' ? null : (
            <SettingRow
              follows
              name={MODEL_WORDS.keepCaches}
              scope={W.defaultScope}
              defaultText={yesNo(D.caches)}
              same={f.caches === D.caches}
              locked={f.locked}
              onUseDefault={() => f.setCaches(D.caches)}
              control={
                <CheckRow
                  label={MODEL_WORDS.keepCaches}
                  help={W.cachesHelp}
                  checked={f.caches}
                  changed={f.diff.caches}
                  onChange={f.setCaches}
                />
              }
            />
          )}
        </SettingRows>
        {r.visibility === 'public' ? <Message tone="note">{MODEL_WORDS.publicNoKeep}</Message> : null}
      </Pane>

      {/* LOOK407 (owner D737): no setting here; every repository follows the pool's Where jobs run tab. */}
      <Pane title={W.policyHosted} id="hosted-fallback">
        <Message tone="note">
          {W.policyHostedPool} <TextLink to={WHERE_PATH}>{W.policyHostedLink}</TextLink>
        </Message>
      </Pane>
    </Stack>
  );
}

