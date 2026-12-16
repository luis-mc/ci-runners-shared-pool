// LOOK397 (owner D726): the Policy tab of a repository page. Every setting is a shared setting row: the field with one line of
// when to change it, the default on the right, and Use the default when the value is not the default. The hosted fallback is
// the last frame. The form state lives in the page body (Repositories.tsx), so switching a tab loses nothing; the tab's own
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
} from '@snap/ui';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';
import { MACHINES_PATH } from '../crsp/common/paths';
import { RUNNER_WORDS } from '../crsp/setup/runners/words';
import { MODEL_WORDS } from '../runnermodel/words';
import { NO_CAPACITY } from './runnerKinds';
import type { HostedState } from './fallback';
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
  hostedMode: 'wait' as HostedState['mode'],
  cap: 0,
  hostedLabel: '',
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
  hosted: HostedState;
  /** The hosted fallback as saved, to mark the fields that changed. */
  hostedSaved: HostedState;
  setHosted: (v: HostedState) => void;
  /** Which fields differ from what is saved. */
  diff: Record<'labels' | 'groups' | 'max' | 'priority' | 'forks' | 'jobDb' | 'caches' | 'hosted', boolean>;
  /** Why a viewer cannot change anything (UX-38). */
  locked: string | undefined;
}

/** The names of the settings whose value is not the default, as the Overview counts them. */
export function changedFromDefault(f: Pick<PolicyForm, 'labels' | 'groups' | 'max' | 'priority' | 'forks' | 'jobDb' | 'caches' | 'hosted'>): string[] {
  const out: string[] = [];
  const D = POLICY_DEFAULTS;
  if (f.labels.trim() !== D.labels) out.push('Labels');
  if (f.groups.trim() !== D.groups) out.push('Runner groups');
  if (f.max !== D.max) out.push('Maximum parallel jobs');
  if (f.priority !== D.priority) out.push('Priority');
  if (f.forks !== D.forks) out.push('Run jobs from public forks');
  if (f.jobDb !== D.jobDb) out.push('A database for each job');
  if (f.caches !== D.caches) out.push('Keep caches between jobs');
  if (f.hosted.mode !== D.hostedMode) out.push('When no crsp machine can take the jobs');
  else if (f.hosted.mode === 'hosted' && f.hosted.cap !== D.cap) out.push('Monthly cap of hosted minutes');
  return out;
}

const OS = ['linux', 'windows', 'macos'] as const;
const OS_NAME = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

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

      <Pane title={W.policyHosted} id="hosted-fallback">
        <SettingRows>
          <SettingRow
            follows
            name="When no crsp machine can take these jobs"
            scope={W.defaultScope}
            defaultText={W.waitDefault}
            same={f.hosted.mode === D.hostedMode}
            locked={f.locked}
            onUseDefault={() => f.setHosted({ ...f.hosted, mode: D.hostedMode })}
            control={
              <ChoiceField
                label="When no crsp machine can take these jobs"
                help={W.hostedHelp}
                value={f.hosted.mode}
                changed={f.hosted.mode !== f.hostedSaved.mode}
                onChange={(v) => f.setHosted({ ...f.hosted, mode: v === 'hosted' ? 'hosted' : 'wait' })}
                choices={[
                  { value: 'wait', label: 'Wait for a crsp machine' },
                  { value: 'hosted', label: 'Run on GitHub-hosted runners' },
                ]}
              />
            }
          />
          {f.hosted.mode === 'hosted' ? (
            <>
              <SettingRow
                follows
                name="Monthly cap of hosted minutes"
                scope={W.defaultScope}
                defaultText={W.noCap}
                same={f.hosted.cap === D.cap}
                locked={f.locked}
                onUseDefault={() => f.setHosted({ ...f.hosted, cap: D.cap })}
                control={
                  <NumberField
                    label="Monthly cap of hosted minutes"
                    help={W.capHelp}
                    value={f.hosted.cap}
                    changed={f.hosted.cap !== f.hostedSaved.cap}
                    min={0}
                    onChange={(v) => f.setHosted({ ...f.hosted, cap: v })}
                  />
                }
              />
              {OS.map((os) => (
                <SettingRow
                  follows
                  key={os}
                  name={`Hosted label for ${OS_NAME[os]}`}
                  scope={W.defaultScope}
                  defaultText={W.hostedLabelDefault(os === 'linux' ? 'ubuntu' : os)}
                  same={f.hosted.labels[os] === D.hostedLabel}
                  locked={f.locked}
                  onUseDefault={() =>
                    f.setHosted({ ...f.hosted, labels: { ...f.hosted.labels, [os]: D.hostedLabel } })
                  }
                  control={
                    <TextField
                      label={`Hosted label for ${OS_NAME[os]}`}
                      optional
                      value={f.hosted.labels[os]}
                      changed={f.hosted.labels[os] !== f.hostedSaved.labels[os]}
                      onChange={(v) =>
                        f.setHosted({ ...f.hosted, labels: { ...f.hosted.labels, [os]: v } })
                      }
                      help="Blank uses the default."
                    />
                  }
                />
              ))}
            </>
          ) : null}
        </SettingRows>
        {f.hosted.mode === 'hosted' ? (
          <Message tone="needs-you">
            GitHub may bill these minutes for a private repository. crsp switches back as soon as a machine is up.
          </Message>
        ) : null}
      </Pane>
    </Stack>
  );
}

