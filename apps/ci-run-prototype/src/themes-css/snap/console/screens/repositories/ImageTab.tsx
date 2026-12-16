// LOOK397 (owner D726): the Image tab of a repository page: the image profile and the extra packages, one Save bar for both.
// The profile row says what the picked profile adds in the choice itself; the services it starts are one note, drawn only
// when there are some (the old pane said "Adds nothing." and "Starts no services." twice and kept a disabled button).
import {
  ChoiceField,
  EditBar,
  Message,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  TextAreaField,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { REPO_WORDS as W } from '../crsp/setup/repositories/repoWords';
import { DECIDE, profileChoices, servicesLine } from './ImageProfile';
import type { RepositoryParts } from './Repositories';

/** The profile as the page's summary line reads it: its title, or Base when crsp decides. */
export function useImageProfileTitle(repositoryId: number, refresh: unknown): string | undefined {
  const client = useClient();
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/image-profile', {
          params: { path: { repositoryId } },
        }),
      ),
    [client, repositoryId],
    [refresh],
  );
  if (result.state !== 'ready') return undefined;
  const c = result.data;
  return (c.choices.find((p) => p.id === c.chosen) ?? c.profile).title;
}

export function ImageTab({
  repositoryId,
  packages,
  onSaved,
}: {
  repositoryId: number;
  packages: RepositoryParts['packages'];
  onSaved: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/image-profile', {
          params: { path: { repositoryId } },
        }),
      ),
    [client, repositoryId],
  );
  const [value, setValue] = useState<string | undefined>(undefined);
  const [saved, setSaved] = useState('');
  const chosen = result.state === 'ready' ? result.data.chosen : undefined;
  useEffect(() => setValue(chosen), [chosen]);
  const why = session.whyNot('admin');
  const profileChanged = chosen !== undefined && value !== undefined && value !== chosen;
  const save = useCommand(async () => {
    setSaved('');
    if (profileChanged)
      await unwrap(
        client.PUT('/api/v1/repositories/{repositoryId}/image-profile', {
          params: { path: { repositoryId } },
          body: { profile_id: value },
        }),
      );
    if (packages.changed) await packages.save();
    setSaved(profileChanged ? W.profileSaved : 'Saved.');
    reload();
    onSaved();
  });
  const cancel = () => {
    setValue(chosen);
    packages.reset();
    setSaved('');
  };
  return (
    <Stack>
      <Load result={result} what="the image profile" reload={reload}>
        {(c) => {
          const shown = c.choices.find((p) => p.id === value) ?? c.profile;
          const services = servicesLine(value === DECIDE ? c.profile : shown);
          return (
            <Pane title={W.profileTitle}>
              <Stack>
                <SettingRows>
                  <SettingRow
                    follows
                    name={W.profileTitle}
                    scope={W.defaultScope}
                    defaultText={W.profileDefault}
                    same={(value ?? c.chosen) === DECIDE}
                    locked={why}
                    onUseDefault={() => setValue(DECIDE)}
                    control={
                      <ChoiceField
                        label={W.profileTitle}
                        help={W.profileLead}
                        value={value ?? c.chosen}
                        changed={profileChanged}
                        onChange={(v) => {
                          setSaved('');
                          setValue(v);
                        }}
                        choices={profileChoices(c)}
                      />
                    }
                  />
                </SettingRows>
                {services === 'Starts no services.' ? null : <Message tone="note">{services}</Message>}
              </Stack>
            </Pane>
          );
        }}
      </Load>
      <Pane title={W.packagesTitle}>
        <Stack>
          <SettingRows>
            <SettingRow
              follows
              name={W.packagesTitle}
              scope={W.defaultScope}
              defaultText={W.none}
              same={packages.text.trim() === ''}
              locked={why}
              onUseDefault={() => packages.set('')}
              control={
                <TextAreaField
                  label={W.packagesTitle}
                  help="Distribution packages added to the pool image, one name per line. Add one only when a job fails for lack of it."
                  value={packages.text}
                  changed={packages.changed}
                  onChange={packages.set}
                  rows={6}
                  width="full"
                  mono
                  optional
                  error={packages.error}
                />
              }
            />
          </SettingRows>
          <Message tone="note">
            A changed list builds a new image aside. Running jobs keep the old image until they end.
          </Message>
        </Stack>
      </Pane>
      {saved ? <Message tone="done">{saved}</Message> : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
      <EditBar
        changes={(profileChanged ? 1 : 0) + (packages.changed ? 1 : 0)}
        submit={false}
        onSave={() => void save.run()}
        onCancel={cancel}
        busy={save.busy}
        blocked={Boolean(why) || Boolean(packages.error)}
        why={why ?? packages.error}
      />
    </Stack>
  );
}
