// The Profiles tab of the Images page (CRSP768, prototype `ProfilesTab`): each image profile with its base, layers,
// toolchains and the repositories that chose it; a row opens the facts. Below, the extra packages of each repository
// (LOOK187's "Image for each repository" fold), the console's existing edit, on the tab of the profiles.
import {
  ActionBar,
  Button,
  ChoiceField,
  Empty,
  FactGrid,
  Message,
  Pane,
  Stack,
  Table,
  Text,
  TextField,
  type Column,
} from '@snap/ui';
import { useEffect, useMemo, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useCommand, useLoad } from '../../../api/hooks';
import { useSession } from '../../../auth/session';
import { Load } from '../../common';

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
      <Pane title="Image for each repository">
        <RepositoryPackages />
      </Pane>
    </>
  );
}

function RepositoryPackages() {
  const client = useClient();
  const session = useSession();
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/github/repositories', { signal })),
    [],
  );
  return (
    <Load result={result} what="repositories" reload={reload}>
      {(data) =>
        data.items.length === 0 ? (
          <Empty title="No repository yet. Add one to choose its extra packages." />
        ) : (
          <PackagesForm
            repos={data.items.map((r) => ({ id: r.id, name: r.full_name }))}
            admin={session.can('admin')}
            why={session.whyNot('admin')}
          />
        )
      }
    </Load>
  );
}

function PackagesForm({
  repos,
  admin,
  why,
}: {
  repos: readonly { id: string | number; name: string }[];
  admin: boolean;
  why: string | undefined;
}) {
  const client = useClient();
  const [repoId, setRepoId] = useState(String(repos[0]?.id ?? ''));
  const repo = useMemo(() => repos.find((r) => String(r.id) === repoId), [repos, repoId]);
  const { result } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/extra-packages', {
          params: { path: { repositoryId: Number(repoId) } },
          signal,
        }),
      ),
    [repoId],
  );
  const saved = result.state === 'ready' ? result.data.text : '';
  const [text, setText] = useState<string | undefined>(undefined);
  const [keep, setKeep] = useState<string | undefined>(undefined);
  useEffect(() => {
    setText(undefined);
    setKeep(undefined);
  }, [repoId]);
  const shown = text ?? keep ?? saved;
  const base = keep ?? saved;
  const save = useCommand(async () => {
    const list = await unwrap(
      client.PUT('/api/v1/repositories/{repositoryId}/extra-packages', {
        params: { path: { repositoryId: Number(repoId) } },
        body: { text: shown },
      }),
    );
    setKeep(list.text);
    setText(undefined);
  });
  return (
    <Stack>
      <ChoiceField
        label="Repository"
        value={repoId}
        onChange={setRepoId}
        choices={repos.map((r) => ({ value: String(r.id), label: r.name }))}
      />
      <Text tone="muted">
        {`Detected: the layers in the workflows of ${repo?.name ?? 'this repository'}. Add packages only when a job needs one the workflows do not install.`}
      </Text>
      <TextField
        label="Extra packages"
        value={shown}
        onChange={setText}
        help="System packages, one for each line, for example ffmpeg."
      />
      <ActionBar
        label="Extra packages"
        status={
          save.busy
            ? 'Saving'
            : shown === base
              ? ''
              : 'Unsaved change'
        }
        primary={
          <Button
            kind="primary"
            onPress={() => void save.run()}
            busy={save.busy}
            busyLabel="Saving"
            disabled={!admin || shown === base}
            reason={admin ? undefined : why}
            reasonQuiet
          >
            Save packages
          </Button>
        }
      />
      {save.error ? (
        <Message tone="problem">{`Could not save the packages. ${save.error}`}</Message>
      ) : null}
    </Stack>
  );
}
