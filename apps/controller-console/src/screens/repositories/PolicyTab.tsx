// LOOK397 (owner D726): the Policy tab of a repository page. Every setting is a shared setting row: the field with one line of
// when to change it, the default on the right, and Use the default when the value is not the default. The last frame points to the pool's Where jobs run tab. The form state lives in the page body (Repositories.tsx), so switching a tab loses nothing; the tab's own
// Save bar is drawn by the page.
import { useState } from 'react';
import {
  LinkButton,
  Message,
  NumberField,
  Pane,
  RowMenu,
  SettingRow,
  SettingRows,
  Stack,
  StatusRow,
  StatusRows,
  TextLink,
} from '@crsp/ui';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';
import { MACHINES_PATH } from '../crsp/common/paths';
import { NO_CAPACITY } from './runnerKinds';
import type { Repository } from './plans';

/** The pool's Where jobs run page: every repository follows it (D737). */
const WHERE_PATH = '/pool/configuration/where';

/** What a repository starts with: the values of the policy a new repository gets. */
export const POLICY_DEFAULTS = { max: 6, priority: 10 } as const;

/** The two policy values the page body holds (D776 to D781: labels, groups, forks, database and caches are not fields). */
export interface PolicyForm {
  max: number;
  setMax: (v: number) => void;
  priority: number;
  setPriority: (v: number) => void;
  /** Which fields differ from what is saved. */
  diff: Record<'max' | 'priority', boolean>;
  /** Why a viewer cannot change anything (UX-38). */
  locked: string | undefined;
}

/** The names of the settings whose value is not the default, as the Overview counts them. */
export function changedFromDefault(f: Pick<PolicyForm, 'max' | 'priority'>): string[] {
  // LOOK418 (D776, D777, D779 to D781): the policy is two overrides now (parallel jobs, priority); the rest is a fact or follows the pool.
  const out: string[] = [];
  const D = POLICY_DEFAULTS;
  if (f.max !== D.max) out.push('Maximum parallel jobs');
  if (f.priority !== D.priority) out.push('Priority');
  return out;
}

export function PolicyTab({ r, f }: { r: Repository; f: PolicyForm }) {
  const D = POLICY_DEFAULTS;
  const [editing, setEditing] = useState<'max' | 'priority' | undefined>(undefined);
  const showMax = editing === 'max' || f.max !== D.max;
  const showPriority = editing === 'priority' || f.priority !== D.priority;
  return (
    <Stack>
      {/* LOOK418 (F13, D776 to D781): no Labels, no Runner groups, no text field. Fair share by default; an override is a row menu item. */}
      <Pane title={W.policyRouting}>
        <Stack>
          <StatusRows label={W.policyRouting}>
            <StatusRow
              kind="info"
              word={W.policyFair}
              title={W.policyMaxRow(f.max, f.max === D.max)}
              actions={
                <RowMenu
                  label={W.policyOverrideMenu}
                  name={W.policyMaxName}
                  items={[{ value: 'max', label: W.policyOverrideMax }]}
                  onPick={() => setEditing('max')}
                />
              }
            />
            <StatusRow
              kind="info"
              word={W.policyFair}
              title={W.policyPriorityRow(f.priority, f.priority === D.priority)}
              actions={
                <RowMenu
                  label={W.policyOverrideMenu}
                  name={W.policyPriorityName}
                  items={[{ value: 'priority', label: W.policyOverridePriority }]}
                  onPick={() => setEditing('priority')}
                />
              }
            />
          </StatusRows>
          {showMax || showPriority ? (
            <SettingRows>
              {showMax ? (
                <SettingRow
                  name="Maximum parallel jobs"
                  scope={W.defaultScope}
                  defaultText={String(D.max)}
                  same={f.max === D.max}
                  locked={f.locked}
                  onUseDefault={() => {
                    f.setMax(D.max);
                    setEditing(undefined);
                  }}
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
              ) : null}
              {showPriority ? (
                <SettingRow
                  name="Priority"
                  scope={W.defaultScope}
                  defaultText={String(D.priority)}
                  same={f.priority === D.priority}
                  locked={f.locked}
                  onUseDefault={() => {
                    f.setPriority(D.priority);
                    setEditing(undefined);
                  }}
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
              ) : null}
            </SettingRows>
          ) : null}
        </Stack>
        {r.pool_on && r.ephemeral_capacity === false ? (
          <Message
            tone="needs-you"
            action={<LinkButton to={MACHINES_PATH}>{W.openMachines}</LinkButton>}
          >
            {NO_CAPACITY}
          </Message>
        ) : null}
      </Pane>

      {/* D798, D799, D781: facts, not switches. Forks run on GitHub-hosted runners; each job has its own database when its workflow asks;
          caches are automatic; secrets stay in GitHub. */}
      <Pane title={W.policyFacts}>
        <StatusRows label={W.policyFacts}>
          {r.visibility === 'public' ? (
            <StatusRow kind="ok" word={W.policyFact} title={W.factForks} />
          ) : null}
          <StatusRow kind="ok" word={W.policyFact} title={W.factDb} />
          <StatusRow kind="ok" word={W.policyFact} title={W.factCaches} />
          <StatusRow kind="ok" word={W.policyFact} title={W.factSecrets} />
        </StatusRows>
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
