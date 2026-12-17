// The Profiles tab of the Images page (CRSP768, prototype `ProfilesTab`): each image profile with its base, layers,
// toolchains and the repositories that chose it; a row opens the facts. Below, the pane "Image profile per repository"
// (LOOK236, prototype `ProfilesTab`): one setting row for every repository, the profile it uses against the default,
// and the extra packages of the repository behind its row.
import {
  ActionBar,
  Button,
  Dialog,
  Empty,
  FactGrid,
  Message,
  Pane,
  SelectField,
  SettingRow,
  SettingRows,
  Stack,
  Table,
  TextField,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useCommand, useLoad } from '../../../api/hooks';
import { useSession } from '../../../auth/session';
import { Load } from '../../common';

/** The value of the "let crsp decide" row: no profile is picked. */
const DECIDE = '';

type Profile = Schemas['ImageProfile'];

const layersOf = (p: Profile): string =>
  p.layers.length > 0 ? p.layers.map((l) => l.name).join(', ') : 'none';
const toolchainsOf = (p: Profile): string =>
  p.toolchains.length > 0
    ? p.toolchains.map((t) => `${t.tool} ${t.version}`).join(', ')
    : 'none';
const usedByOf = (p: Profile): string =>
  p.repositories.length > 0 ? p.repositories.join(', ') : '—';

export function ProfilesTab() {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/image-profiles', { signal })),
    [],
  );
  const cols: Column<Profile>[] = [
    {
      id: 'name',
      header: 'Profile',
      grow: 2,
      cell: (p) => p.title,
      sort: (p) => p.title,
      line: 1,
    },
    { id: 'kind', header: 'Kind', cell: (p) => p.kind, sort: (p) => p.kind, line: 1 },
    { id: 'layers', header: 'Layers', cell: layersOf, wrap: true, line: 2 },
    {
      id: 'tools',
      header: 'Toolchains',
      grow: 2,
      cell: toolchainsOf,
      wrap: true,
      line: 2,
    },
    { id: 'used', header: 'Used by', grow: 2, cell: usedByOf, secondary: true },
  ];
  return (
    <>
      <Load result={result} what="the profiles" reload={reload}>
        {(list) => (
          <Pane title="Profiles" count={list.items.length}>
            {list.items.length === 0 ? (
              <Empty title="No profiles yet." />
            ) : (
              <Table
                caption="Profiles"
                columns={cols}
                rows={list.items}
                rowKey={(p) => p.id}
                fold="lines"
                rowLabel={(p) => p.title}
                detail={{
                  label: 'Details',
                  render: (p) => (
                    <FactGrid
                      dense
                      items={[
                        { name: 'Profile', value: p.title },
                        { name: 'Kind', value: p.kind },
                        { name: 'Layers', value: layersOf(p) },
                        { name: 'Toolchains', value: toolchainsOf(p) },
                        {
                          name: 'Services',
                          value:
                            p.services.length > 0
                              ? p.services.map((s) => s.name).join(', ')
                              : 'none',
                        },
                        { name: 'Used by', value: usedByOf(p) },
                      ]}
                    />
                  ),
                }}
              />
            )}
          </Pane>
        )}
      </Load>
      <RepositoryProfiles />
    </>
  );
}

type Chosen = Schemas['RepositoryImageProfile'];
interface RepoChoice {
  id: number;
  short: string;
  name: string;
  chosen: Chosen;
}

/** The short name of a repository, as the prototype shows it: "ci-runners" for "luis-mc/ci-runners". */
const shortOf = (fullName: string): string => fullName.split('/').pop() ?? fullName;

function RepositoryProfiles() {
  const client = useClient();
  const { result, reload } = useLoad(async (signal) => {
    const repos = await unwrap(client.GET('/api/v1/github/repositories', { signal }));
    return Promise.all(
      repos.items.map(async (r): Promise<RepoChoice> => ({
        id: Number(r.id),
        short: shortOf(r.full_name),
        name: r.full_name,
        chosen: await unwrap(
          client.GET('/api/v1/repositories/{repositoryId}/image-profile', {
            params: { path: { repositoryId: Number(r.id) } },
            signal,
          }),
        ),
      })),
    );
  }, []);
  return (
    <Load result={result} what="the repositories" reload={reload}>
      {(repos) => <ProfileRows repos={repos} onSaved={reload} />}
    </Load>
  );
}

function ProfileRows({
  repos,
  onSaved,
}: {
  repos: readonly RepoChoice[];
  onSaved: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const [draft, setDraft] = useState<Readonly<Record<number, string>>>({});
  const [packagesOf, setPackagesOf] = useState<RepoChoice | undefined>(undefined);
  const valueOf = (r: RepoChoice): string => draft[r.id] ?? r.chosen.chosen;
  const changed = repos.filter((r) => valueOf(r) !== r.chosen.chosen);
  const save = useCommand(async () => {
    for (const r of changed) {
      await unwrap(
        client.PUT('/api/v1/repositories/{repositoryId}/image-profile', {
          params: { path: { repositoryId: r.id } },
          body: { profile_id: valueOf(r) },
        }),
      );
    }
    setDraft({});
    onSaved();
  });
  const set = (id: number, v: string) => setDraft((d) => ({ ...d, [id]: v }));
  return (
    <Pane title="Image profile per repository" count={repos.length}>
      {repos.length === 0 ? (
        <Empty title="No repository yet. Add one to choose its image profile." />
      ) : (
        <Stack>
          <SettingRows>
            {repos.map((r) => (
              <SettingRow
                key={r.id}
                name={r.short}
                scope="Default"
                defaultText="Let crsp decide"
                same={valueOf(r) === DECIDE}
                locked={why}
                onUseDefault={() => set(r.id, DECIDE)}
                control={
                  <>
                    <SelectField
                      label={r.short}
                      value={valueOf(r)}
                      onChange={(v) => set(r.id, v)}
                      choices={[
                        { value: DECIDE, label: 'Let crsp decide' },
                        ...r.chosen.choices.map((p) => ({ value: p.id, label: p.title })),
                      ]}
                    />
                    <Button
                      title={`Extra packages of ${r.short}`}
                      onPress={() => setPackagesOf(r)}
                    >
                      Extra packages
                    </Button>
                  </>
                }
              />
            ))}
          </SettingRows>
          <ActionBar
            label="Image profiles"
            status={
              save.busy
                ? 'Saving'
                : changed.length === 0
                  ? 'Nothing changed yet.'
                  : `Unsaved changes (${changed.length})`
            }
            secondary={
              <Button
                disabled={changed.length === 0 || save.busy}
                reason="Nothing changed yet."
                reasonQuiet
                onPress={() => setDraft({})}
              >
                Cancel
              </Button>
            }
            primary={
              <Button
                kind="primary"
                onPress={() => void save.run()}
                busy={save.busy}
                busyLabel="Saving"
                disabled={!admin || changed.length === 0}
                reason={admin ? 'Nothing changed yet.' : why}
                reasonQuiet
              >
                Save profiles
              </Button>
            }
          />
          {save.error ? (
            <Message tone="problem">{`Could not save the profiles. ${save.error}`}</Message>
          ) : null}
        </Stack>
      )}
      {packagesOf ? (
        <PackagesDialog
          repo={packagesOf}
          admin={admin}
          why={why}
          onClose={() => setPackagesOf(undefined)}
        />
      ) : null}
    </Pane>
  );
}

/** The extra packages of one repository, behind its row (the console's existing edit, now per repository). */
function PackagesDialog({
  repo,
  admin,
  why,
  onClose,
}: {
  repo: RepoChoice;
  admin: boolean;
  why: string | undefined;
  onClose: () => void;
}) {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/extra-packages', {
          params: { path: { repositoryId: repo.id } },
          signal,
        }),
      ),
    [repo.id],
  );
  const [text, setText] = useState<string | undefined>(undefined);
  const savedText = result.state === 'ready' ? result.data.text : undefined;
  const shown = text ?? savedText ?? '';
  const save = useCommand(async () => {
    await unwrap(
      client.PUT('/api/v1/repositories/{repositoryId}/extra-packages', {
        params: { path: { repositoryId: repo.id } },
        body: { text: shown },
      }),
    );
    onClose();
  });
  return (
    <Dialog
      title={`Extra packages of ${repo.short}`}
      onClose={onClose}
      initialFocus="first"
      primary={{
        label: 'Save packages',
        onPress: () => void save.run(),
        busy: save.busy,
        busyLabel: 'Saving',
        disabled: !admin || savedText === undefined || shown === savedText,
        reason: admin ? 'Nothing changed yet.' : why,
      }}
    >
      <Load result={result} what="the packages" reload={reload}>
        {() => (
          <Stack>
            <TextField
              label="Extra packages"
              value={shown}
              onChange={setText}
              help="System packages, one for each line, for example ffmpeg. Add packages only when a job needs one the workflows do not install."
            />
            {save.error ? (
              <Message tone="problem">{`Could not save the packages. ${save.error}`}</Message>
            ) : null}
          </Stack>
        )}
      </Load>
    </Dialog>
  );
}
