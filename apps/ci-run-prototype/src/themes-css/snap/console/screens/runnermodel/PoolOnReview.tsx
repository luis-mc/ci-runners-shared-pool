// LOOK368 (D90, D96; RES23 section 4 step 2): the Review of Turn on for one repository. crsp read its workflow files;
// each need is one line with one answer, and the wizard's one Apply does them all:
//   Linux jobs run in fresh containers (with their sizes), so nothing is created;
//   Windows or macOS jobs with no kept runner: "Add 1 kept Windows runner on <machine>, size medium", ticked when
//   exactly one machine fits, a machine choice when several do;
//   a system no machine runs, or a public repository's Windows/macOS jobs (never kept runners): they wait, with an
//   unticked "Run it on GitHub-hosted instead";
//   jobs that name GitHub's own labels (ubuntu-latest): they still run on GitHub, with the switch pull request;
//   a runs-on crsp cannot read: "can't tell", with Doctor.
// Shared parts only (Pane, StatusRow, CheckRow, SelectField, LinkButton); words from words.ts.
import {
  CheckRow,
  LinkButton,
  Message,
  Pane,
  SelectField,
  Stack,
  StatusRow,
  StatusRows,
  Text,
  type StatusKind,
} from '@snap/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { errorText, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { modelGet, modelPut, type PoolReview, type ReviewItem } from './api';
import { MODEL_WORDS, SIZE_SHORT } from './words';

const reviewPath = (id: number) => `/api/v1/repositories/${id}/pool-review`;

/** How many kept runners the ticks add: the wizard's primary says it (CORE-5). */
export const keptToAdd = (r: PoolReview): number =>
  r.items.filter((it) => it.kind === 'add_kept' && r.choices.ticked[it.id]).length;

function line(it: ReviewItem, r: PoolReview): { kind: StatusKind; word: string; title: string } {
  const w = MODEL_WORDS.status;
  const ticked = r.choices.ticked[it.id] === true;
  switch (it.kind) {
    case 'linux':
      return it.machine
        ? {
            kind: 'ok',
            word: w.ready,
            title: MODEL_WORDS.linuxJobs(
              it.jobs,
              it.sizes.map((s) => `${s.jobs} ${SIZE_SHORT[s.size]}`).join(', '),
              it.machine.name,
              it.up_to,
            ),
          }
        : { kind: 'waiting', word: w.waits, title: MODEL_WORDS.linuxNoMachine(it.jobs) };
    case 'add_kept':
      return {
        kind: ticked ? 'running' : 'waiting',
        word: ticked ? w.adds : w.waits,
        title: MODEL_WORDS.needsKept(it.jobs, it.os),
      };
    case 'kept_ready':
      return { kind: 'ok', word: w.ready, title: MODEL_WORDS.keptReady(it.jobs, it.os, it.machine) };
    case 'no_machine':
    case 'public_kept':
      return {
        kind: ticked ? 'info' : 'waiting',
        word: ticked ? w.github : w.waits,
        title: (it.kind === 'no_machine' ? MODEL_WORDS.noMachine : MODEL_WORDS.publicKept)(
          it.jobs,
          it.os,
        ),
      };
    case 'hosted_label':
      return { kind: 'info', word: w.github, title: MODEL_WORDS.hostedLabel(it.jobs, it.label) };
    case 'cant_tell':
      return { kind: 'off', word: w.cantTell, title: MODEL_WORDS.cantTell(it.jobs, it.what) };
  }
}

export function PoolOnReview({
  repositoryId,
  onRead,
}: {
  repositoryId: number;
  /** The Review was read (and each time an answer changes): the wizard turns its Apply on and counts what it adds. */
  onRead: (r: PoolReview) => void;
}) {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) => modelGet<PoolReview>(client, reviewPath(repositoryId), signal),
    [repositoryId],
  );
  const [now, setNow] = useState<PoolReview | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const loaded = result.state === 'ready' ? result.data : undefined;
  useEffect(() => {
    if (loaded) {
      setNow(loaded);
      onRead(loaded);
    }
  }, [loaded]);
  const answer = (body: { ticked?: Record<string, boolean>; machine?: Record<string, string> }) => {
    setError(undefined);
    void modelPut<PoolReview>(client, `${reviewPath(repositoryId)}/choices`, body)
      .then((r) => {
        setNow(r);
        onRead(r);
      })
      .catch((e: unknown) => setError(errorText(e)));
  };

  const actionOf = (it: ReviewItem, r: PoolReview): ReactNode => {
    const ticked = r.choices.ticked[it.id] === true;
    switch (it.kind) {
      case 'add_kept': {
        const machineId = r.choices.machine[it.id] ?? it.machines[0]?.id ?? '';
        const name = it.machines.find((m) => m.id === machineId)?.name ?? '';
        return (
          <Stack>
            {it.machines.length > 1 ? (
              <SelectField
                label={MODEL_WORDS.machineName}
                value={machineId}
                choices={it.machines.map((m) => ({ value: m.id, label: m.name }))}
                onChange={(v) => answer({ machine: { [it.id]: v } })}
              />
            ) : null}
            <CheckRow
              label={MODEL_WORDS.addKept(it.os, name, it.size)}
              help={MODEL_WORDS.addKeptHelp(it.machines.length)}
              stacked
              checked={ticked}
              onChange={(v) => answer({ ticked: { [it.id]: v } })}
            />
          </Stack>
        );
      }
      case 'no_machine':
      case 'public_kept':
        return (
          <CheckRow
            label={MODEL_WORDS.hostedInstead(it.jobs)}
            help={MODEL_WORDS.hostedHelp}
            stacked
            checked={ticked}
            onChange={(v) => answer({ ticked: { [it.id]: v } })}
          />
        );
      case 'hosted_label':
        return (
          <LinkButton to={`/pool/repositories/${r.full_name}#runs-on-pr`}>
            {MODEL_WORDS.openSwitch}
          </LinkButton>
        );
      case 'cant_tell':
        return <LinkButton to="/doctor">{MODEL_WORDS.openDoctor}</LinkButton>;
      default:
        return undefined;
    }
  };

  return (
    <Load result={result} what="the workflow files" reload={reload}>
      {() => {
        const r = now ?? loaded;
        if (!r) return null;
        return (
          <Pane title={MODEL_WORDS.reviewTitle(r.full_name)} count={r.items.length}>
            <Stack>
              <Text tone="muted">{MODEL_WORDS.reviewLead}</Text>
              <StatusRows label={MODEL_WORDS.reviewTitle(r.full_name)}>
                {r.items.map((it) => {
                  const l = line(it, r);
                  const act = actionOf(it, r);
                  return (
                    <StatusRow
                      key={it.id}
                      kind={l.kind}
                      word={l.word}
                      title={l.title}
                      actions={act}
                    />
                  );
                })}
              </StatusRows>
              {error ? <Message tone="problem">{`Could not save. ${error}`}</Message> : null}
            </Stack>
          </Pane>
        );
      }}
    </Load>
  );
}
