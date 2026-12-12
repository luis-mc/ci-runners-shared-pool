// Pool setup (CRSP340, the owner's pick of option 5): the health tiles, then the repositories in three groups, Needs
// you, Using the pool and Not using the pool, one action for each group and one tick row for each repository. The page
// passes data; the shared parts draw (UX-7, UX-11, UX-16, CORE-1 to CORE-7). The words are in content.md.
import {
  Button,
  CheckRow,
  CommandLine,
  LinkButton,
  ListToolbar,
  Message,
  Pane,
  Stack,
  StatGrid,
  StatTile,
  Text,
} from '@snap/ui';
import { Fragment, type Dispatch, type SetStateAction } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { POLLING_SENTENCE, deliveryStatus, noWebhook } from './webhookHealth';
import type { Repository } from './plans';
import { canRunJobs, needsWhyLine, repoPath } from './needs';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The three groups of the page. A repository that uses the pool and has a wrong or missing variable needs you. */
export function groupsOf(
  list: readonly Repository[],
  broken: (r: Repository) => boolean,
): { bad: Repository[]; good: Repository[]; not: Repository[] } {
  const bad = list.filter((r) => r.pool_on && broken(r));
  return {
    bad,
    good: list.filter((r) => r.pool_on && !broken(r)),
    not: list.filter((r) => !r.pool_on),
  };
}

/** The four health tiles: machines, runners, the GitHub App and the repositories. */
export function PoolHealth({
  all,
  listed,
  needsYou,
}: {
  all: readonly Repository[];
  listed: readonly Repository[];
  needsYou: number;
}) {
  const client = useClient();
  const machines = useLoad(() => unwrap(client.GET('/api/v1/machines')), []);
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), []);
  const ms = machines.result.state === 'ready' ? machines.result.data.items : undefined;
  const rs = runners.result.state === 'ready' ? runners.result.data.items : undefined;
  const online = ms?.filter((m) => m.online).length ?? 0;
  const ready = rs?.filter((r) => r.state === 'idle' || r.state === 'busy') ?? [];
  const using = listed.filter((r) => r.pool_on);
  // A repository counts when its jobs can really run in the pool, not when the pool is only switched on (CRSP498).
  const canRun = using.filter(canRunJobs).length;
  const notReady = using.length - canRun;
  const missed = all.filter(
    (r) => r.pool_on && deliveryStatus(r).kind === 'failed',
  ).length;
  return (
    <StatGrid>
      <StatTile
        label="Machines"
        glyph
        tone={ms && online < ms.length ? 'warn' : 'ok'}
        {...(ms ? { value: String(online), unit: 'online' } : {})}
        change={ms && online < ms.length ? 'worse' : 'same'}
        changeText={
          !ms
            ? ''
            : online < ms.length
              ? `${ms.length - online} offline`
              : ms.length === 2
                ? 'both ready'
                : 'all ready'
        }
        to="/pool/machines"
        linkName="Open Machines"
        loading={!ms}
      />
      <StatTile
        label="Runners"
        glyph
        tone={rs && ready.length < rs.length ? 'warn' : 'ok'}
        {...(rs ? { value: String(ready.length), unit: 'ready' } : {})}
        change={rs && ready.length < rs.length ? 'worse' : 'same'}
        changeText={
          !rs ? '' : ready.length < rs.length ? `${rs.length - ready.length} not ready` : 'all ready'
        }
        to="/pool/runners"
        linkName="Open Runners"
        loading={!rs}
      />
      <StatTile
        label="GitHub App"
        glyph
        tone={missed > 0 ? 'warn' : 'ok'}
        value="Installed"
        change={missed > 0 ? 'worse' : 'better'}
        changeText={
          missed > 0
            ? `${count(missed, 'repository', 'repositories')} missed a delivery`
            : noWebhook(all)
              ? POLLING_SENTENCE
              : 'webhooks delivering'
        }
      />
      <StatTile
        label="Repositories"
        glyph
        tone={needsYou > 0 || notReady > 0 ? 'warn' : 'info'}
        value={`${canRun} of ${listed.length}`}
        unit="can run jobs"
        change={needsYou > 0 || notReady > 0 ? 'worse' : 'same'}
        changeText={
          notReady > 0
            ? `${notReady} not ready`
            : needsYou > 0
              ? `${needsYou} needs you`
              : 'all well'
        }
      />
    </StatGrid>
  );
}

/** One group: its title and count, a button for its ticked rows (unless the bar owns it), and one tick row each. */
export function PoolGroup({
  title,
  rows,
  picked,
  setPicked,
  action,
  blocked,
  why,
  aside,
  saysWhy = false,
  onAct,
  empty = 'Nothing here.',
  cli,
}: {
  title: string;
  /** The crsp command that lists the same rows; drawn only by a layout that shows command lines. */
  cli?: string | undefined;
  /** What the group says when it has no row (UX-6); the default is for a group that is shown only with rows. */
  empty?: string | undefined;
  rows: readonly Repository[];
  picked: ReadonlySet<number>;
  setPicked: Dispatch<SetStateAction<Set<number>>>;
  /** The button word for n ticked rows. Omitted when the page bar carries this group's action. */
  action?: ((n: number) => string) | undefined;
  /** The action is locked for everybody (not an admin). */
  blocked?: string | undefined;
  /** Why one repository cannot be ticked. */
  why: (r: Repository) => string | undefined;
  /** A word at the end of the row: what needs the owner, or why the pool is off. */
  aside?:
    | ((r: Repository) => { word: string; needsYou: boolean; to?: string } | undefined)
    | undefined;
  /** Say below the row why a repository is not ready and where to fix it (OPS99). */
  saysWhy?: boolean | undefined;
  onAct: (rows: Repository[]) => void;
}) {
  const sel = rows.filter((r) => picked.has(r.id));
  // UX-12: Select all N counts the rows that can be ticked; Clear unticks this group's rows.
  const ticks = rows.filter((r) => !why(r));
  const ids = new Set(rows.map((r) => r.id));
  // A functional update: two ticks before the page draws again both count (a lost tick under load).
  const toggle = (id: number) =>
    setPicked((p) => {
      const n = new Set(p);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  return (
    <Pane
      title={title}
      count={rows.length}
      actions={
        // CRSP412 (UX-38): an empty group has nothing to tick, so it shows no locked button.
        action && rows.length > 0 ? (
          <Button
            disabled={sel.length === 0 || blocked !== undefined}
            reason={blocked ?? 'Tick at least one repository.'}
            onPress={() => onAct(sel)}
          >
            {action(sel.length)}
          </Button>
        ) : undefined
      }
    >
      <Stack gap="tight">
        <CommandLine cli={cli} />
        {ticks.length > 0 ? (
          <ListToolbar
            label={title}
            selection={
              <>
                <Button
                  onPress={() =>
                    setPicked((p) => new Set([...p, ...ticks.map((r) => r.id)]))
                  }
                >
                  {`Select all ${ticks.length}`}
                </Button>
                <Button
                  onPress={() =>
                    setPicked((p) => new Set([...p].filter((id) => !ids.has(id))))
                  }
                  disabled={sel.length === 0}
                  title="Nothing is selected."
                >
                  Clear
                </Button>
              </>
            }
          />
        ) : null}
        {rows.length === 0 ? <Text tone="muted">{empty}</Text> : null}
        {rows.map((r) => {
          const locked = why(r);
          const a = aside?.(r);
          const w = saysWhy ? needsWhyLine(r) : undefined;
          return (
            <Fragment key={r.id}>
              <CheckRow
                label={r.full_name}
                to={repoPath(r.full_name)}
                checked={picked.has(r.id)}
                onChange={() => toggle(r.id)}
                {...(locked ? { disabledReason: locked } : {})}
                {...(a
                  ? {
                      aside: a.word,
                      ...(a.to ? { asideTo: a.to } : {}),
                      ...(a.needsYou ? { asideTone: 'needs-you' as const } : {}),
                    }
                  : {})}
              />
              {w ? (
                <Message
                  tone="needs-you"
                  action={<LinkButton to={w.to}>{w.label}</LinkButton>}
                >
                  {w.text}
                </Message>
              ) : null}
            </Fragment>
          );
        })}
      </Stack>
    </Pane>
  );
}
