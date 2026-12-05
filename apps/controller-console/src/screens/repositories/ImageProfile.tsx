// The image profile of a repository's pool (registry R5.77, R5.78; CRSP457). The owner picks the profile and sees the
// layers and services it adds, so a repository that needs LLVM (cargo-xwin) picks Rust and cross builds. Words: content.md,
// Image profile words.
import { Button, ChoiceField, Message, Pane, Stack, type Choice } from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';

type Choices = Schemas['RepositoryImageProfile'];
type Profile = Schemas['ImageProfile'];

/** The value of the "let crsp decide" row: no profile is picked. */
export const DECIDE = '';

const TOOL_NAMES: Record<string, string> = {
  go: 'Go',
  node: 'Node',
  pnpm: 'pnpm',
  python: 'Python',
  rust: 'Rust',
};

/** A toolchain in words: "Go 1.24.0". An unknown tool keeps its own name. */
function toolName(t: { tool: string; version: string }): string {
  return `${TOOL_NAMES[t.tool] ?? t.tool} ${t.version}`;
}

/** What a profile adds, in words: the tools it installs, then its layers ("Adds Go 1.24.0.", "Adds Rust 1.84.0, LLVM cross-compiler."), or "Adds nothing." on the base profile. */
export function layersLine(p: Pick<Profile, 'layers' | 'toolchains'>): string {
  const parts = [...p.toolchains.map(toolName), ...p.layers.map((l) => l.name)];
  if (parts.length === 0) return 'Adds nothing.';
  return `Adds ${parts.join(', ')}.`;
}

/** The services a profile starts beside each job, in words: "Starts redis (redis:7).". */
export function servicesLine(p: Pick<Profile, 'services'>): string {
  if (p.services.length === 0) return 'Starts no services.';
  return `Starts ${p.services.map((v) => `${v.name} (${v.image})`).join(', ')}.`;
}

/** The rows of the choice: crsp decides, then every profile with the layers it adds. */
export function profileChoices(c: Choices): Choice[] {
  return [
    {
      value: DECIDE,
      label: 'Let crsp decide',
      description: `The profile of the stack, or ${c.choices.find((p) => p.id === 'base')?.title ?? 'Base'}.`,
    },
    ...c.choices.map((p) => ({
      value: p.id,
      label: p.title,
      description: layersLine(p),
    })),
  ];
}

export function ImageProfilePane({ repositoryId }: { repositoryId: number }) {
  const client = useClient();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/image-profile', {
          params: { path: { repositoryId } },
        }),
      ),
    [client, repositoryId],
  );
  return (
    <Load result={result} what="the image profile" reload={reload}>
      {(c) => <ImageProfileForm repositoryId={repositoryId} c={c} onSaved={reload} />}
    </Load>
  );
}

function ImageProfileForm({
  repositoryId,
  c,
  onSaved,
}: {
  repositoryId: number;
  c: Choices;
  onSaved: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const [value, setValue] = useState(c.chosen);
  const [saved, setSaved] = useState(false);
  useEffect(() => setValue(c.chosen), [c.chosen]);
  const shown = c.choices.find((p) => p.id === value) ?? c.profile;
  const save = useCommand(async () => {
    setSaved(false);
    await unwrap(
      client.PUT('/api/v1/repositories/{repositoryId}/image-profile', {
        params: { path: { repositoryId } },
        body: { profile_id: value },
      }),
    );
    setSaved(true);
    onSaved();
  });
  const why = session.whyNot('admin');
  const changed = value !== c.chosen;
  return (
    <Pane title="Image profile">
      <Stack>
        <ChoiceField
          label="Image profile"
          help="The tools the pool image of this repository starts with."
          value={value}
          changed={changed}
          onChange={(v) => {
            setSaved(false);
            setValue(v);
          }}
          choices={profileChoices(c)}
        />
        <Message tone="note">{layersLine(value === DECIDE ? c.profile : shown)}</Message>
        <Message tone="note">
          {servicesLine(value === DECIDE ? c.profile : shown)}
        </Message>
        <Button
          onPress={() => void save.run()}
          busy={save.busy}
          busyLabel="Saving"
          disabled={!changed || Boolean(why)}
          reason={why ?? 'Pick another profile first.'}
        >
          Use this profile
        </Button>
        {saved ? (
          <Message tone="done">
            Image profile saved. The pool image builds again with its layers.
          </Message>
        ) : null}
        {save.error ? (
          <Message tone="problem">Could not save. {save.error}</Message>
        ) : null}
      </Stack>
    </Pane>
  );
}
