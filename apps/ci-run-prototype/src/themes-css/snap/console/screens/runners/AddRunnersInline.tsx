// LOOK393 (owner D712, D715): the Add runners form of a machine's Runners tab. It replaces the stand-alone Add runners wizard:
// no machine to pick (the page is the machine), the number with its room line, the size, and one Add button. A link from a
// repository need or a Doctor fix opens the tab with `?add=1&count=&size=&labels=` and the form comes filled.
import { Button, Cluster, Message, Pane, Stack, Text } from '@snap/ui';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errorText, useClient, type Schemas } from '../../api/api';
import { useMounted } from '../../api/mounted';
import { useSession } from '../../auth/session';
import { planProgress, type Plan } from '../repositories/plans';
import { KEPT_WORDS as K, type SizeName } from '../runnermodel/words';
import { KeptRunnersFields, overRoomText, roomOf, useRunnerFit } from './KeptRunners';
import { makeKeptRunners } from './keptApi';

type Machine = Schemas['Machine'];

const sizeOf = (v: string | null): SizeName | undefined =>
  v === 'small' || v === 'medium' || v === 'large' ? v : undefined;

export function AddRunnersInline({
  m,
  onChanged,
  defaultSize,
}: {
  m: Machine;
  onChanged: () => void;
  /** The size the machine's kept runners have now: a new runner starts there. */
  defaultSize?: SizeName | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const { sleep } = useMounted();
  const [query, setQuery] = useSearchParams();
  // The link's first values (count, size, labels), read once; the person changes any of them.
  const asked = useRef({
    add: query.get('add') === '1',
    count: Number(query.get('count')),
    size: sizeOf(query.get('size')),
    labels: (query.get('labels') ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  }).current;
  const [size, setSize] = useState<SizeName>(asked.size ?? defaultSize ?? 'medium');
  const [count, setCountValue] = useState(Number.isInteger(asked.count) && asked.count >= 1 ? asked.count : 1);
  // The count follows the recommendation until the person (or the link) sets it.
  const countSet = useRef(Number.isInteger(asked.count) && asked.count >= 1);
  const [version, setVersion] = useState(0);
  const fit = useRunnerFit({ machineId: m.id }, m.os, size, version);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [done, setDone] = useState<string | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const top = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!countSet.current && fit?.known) setCountValue(Math.max(1, fit.recommended.count));
  }, [fit]);
  // A link that asks to add scrolls the form into view once.
  useEffect(() => {
    if (asked.add) top.current?.scrollIntoView({ block: 'center' });
  }, [asked.add]);

  const room = roomOf(fit);
  const over = overRoomText(fit, count, size, m.name);
  const labelsText = asked.labels.join(', ');
  const why = !admin
    ? session.whyNot('admin')
    : room === 0
      ? `No room for another ${size} runner on ${m.name}. Choose a smaller size, or make room on the machine.`
      : count < 1
        ? K.zero
        : over;
  const disabled = busy || Boolean(why);

  const add = async () => {
    setBusy(true);
    setProblem(undefined);
    setDone(undefined);
    try {
      const made = await makeKeptRunners(
        client,
        { os: m.os, machineId: m.id, count, size, labels: asked.labels },
        sleep,
        (p) => {
          setPlan(p);
          onChanged();
        },
      );
      if (!made) return;
      setPlan(undefined);
      if (made.state === 'done') {
        setDone(K.added(count, m.name));
        countSet.current = false;
      } else setProblem(K.addFailed(made.steps.find((s) => s.state === 'failed')?.error ?? 'A step failed.'));
      setVersion((n) => n + 1);
      onChanged();
      // The link's values are used: the address goes back to the plain tab.
      if (query.get('add') || query.get('count')) {
        const next = new URLSearchParams(query);
        for (const k of ['add', 'count', 'size', 'labels']) next.delete(k);
        setQuery(next, { replace: true });
      }
    } catch (e) {
      setProblem(K.addFailed(errorText(e)));
    } finally {
      setBusy(false);
    }
  };

  const prog = plan ? planProgress(plan) : { done: 0, total: 0 };
  return (
    <div ref={top}>
      <Pane title={K.addTitle}>
        <Stack>
          {asked.add && !done ? <Message tone="note">{K.filled}</Message> : null}
          <KeptRunnersFields
            machine={m.name}
            count={count}
            onCount={(n) => {
              countSet.current = true;
              setCountValue(n);
            }}
            size={size}
            onSize={setSize}
            fit={fit}
            label={K.countAdd}
            error={over}
            disabled={busy}
          />
          {labelsText ? <Text tone="muted">{K.labelsNote(labelsText)}</Text> : null}
          {problem ? <Message tone="problem">{problem}</Message> : null}
          {done ? <Message tone="done">{done}</Message> : null}
          <Cluster>
            <Button
              kind="primary"
              onPress={() => void add()}
              busy={busy}
              busyLabel={plan ? K.addingProgress(prog.done, prog.total) : K.adding}
              disabled={disabled}
              reason={why}
            >
              {K.add(count)}
            </Button>
          </Cluster>
        </Stack>
      </Pane>
    </div>
  );
}
