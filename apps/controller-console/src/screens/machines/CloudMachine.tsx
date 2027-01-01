// CRSP884 (decision 0010): the page of one AWS machine. It shows the instance, its size and what it costs, and ends it with
// Terminate. There is no Stop: an AWS machine is terminated, and a new one starts in its place with Start a new machine (Q-B).
import {
  Button,
  Cluster,
  FactGrid,
  Message,
  Page,
  PageHeader,
  QuestionCard,
  Stack,
  Text,
  TextLink,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { errorText, unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { TIMING } from '../../timing';
import { Load } from '../common';
import { AWS_PATH } from '../crsp/setup/configuration/configPaths';
import { AWS_MACHINE_WORDS as W } from './awsMachineWords';
import { SIZE_FACTS } from './awsSizes';

export function CloudMachinePage() {
  const { id = '' } = useParams();
  const client = useClient();
  const session = useSession();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<'terminate' | 'start' | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/aws/machines')),
    [client],
  );
  const live =
    result.state === 'ready'
      ? result.data.items.find((m) => m.id === id)?.state !== 'ended'
      : false;
  useEffect(() => {
    if (!live) return;
    const t = setInterval(reload, TIMING.cloudPollMs);
    return () => clearInterval(t);
  }, [live, reload]);
  const blocked = session.can('admin') ? undefined : session.whyNot('admin');

  const act = async (what: 'terminate' | 'start') => {
    setBusy(what);
    setProblem(undefined);
    try {
      await unwrap(
        client.POST(
          what === 'terminate'
            ? '/api/v1/machines/{machineId}/terminate'
            : '/api/v1/machines/{machineId}/start',
          { params: { path: { machineId: id } } },
        ),
      );
      setAsking(false);
      reload();
    } catch (e) {
      setAsking(false);
      setProblem(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  // The title is drawn while loading and when the load fails, so every state has its h1.
  const title =
    (result.state === 'ready'
      ? result.data.items.find((x) => x.id === id)?.name
      : undefined) ?? 'AWS machine';

  return (
    <Page>
      <PageHeader title={title} />
      <Load result={result} what="the AWS machine" reload={reload}>
        {(fleet) => {
          const m = fleet.items.find((x) => x.id === id);
          if (!m) {
            return (
              <Stack>
                <Message tone="note">{W.pageNotFound}</Message>
                <TextLink to={AWS_PATH}>{W.back}</TextLink>
              </Stack>
            );
          }
          const ended = m.state === 'ended';
          const size = SIZE_FACTS[m.type];
          return (
            <Stack>
              <FactGrid
                items={[
                  { name: W.facts.state, value: W.state[m.state] ?? m.state },
                  {
                    name: W.facts.size,
                    value: size ? `${m.type} (${size.cpus} CPUs, ${size.gb} GB)` : m.type,
                  },
                  {
                    name: W.facts.system,
                    value: m.system === 'linux-arm64' ? 'Linux Arm64' : 'Linux x64',
                  },
                  { name: W.facts.region, value: m.region },
                  ...(m.instance ? [{ name: W.facts.instance, value: m.instance }] : []),
                  ...(m.launched_at
                    ? [
                        {
                          name: W.facts.started,
                          value: new Date(m.launched_at).toLocaleString(),
                        },
                      ]
                    : []),
                  ...(m.ended_at
                    ? [
                        {
                          name: W.facts.ended,
                          value:
                            `${new Date(m.ended_at).toLocaleString()}. ${m.ended_by ? (W.endedBy[m.ended_by] ?? '') : ''}`.trim(),
                        },
                      ]
                    : []),
                  { name: W.facts.price, value: W.price(m.hourly_usd) },
                  {
                    name: W.facts.month,
                    value: W.month(fleet.spent_usd, fleet.monthly_usd),
                  },
                ]}
              />
              <Text tone="muted">{W.cost}</Text>
              {problem ? <Message tone="problem">{problem}</Message> : null}
              {asking ? (
                <QuestionCard
                  title={W.terminateTitle}
                  intro={W.terminateIntro}
                  items={W.terminateItems}
                  action={W.terminate}
                  busyLabel={W.terminating}
                  busy={busy === 'terminate'}
                  onCancel={() => setAsking(false)}
                  onConfirm={() => void act('terminate')}
                />
              ) : (
                <Cluster>
                  {ended ? (
                    <Button
                      onPress={() => void act('start')}
                      kind="primary"
                      busy={busy === 'start'}
                      busyLabel={W.starting}
                      disabled={Boolean(blocked)}
                      {...(blocked ? { reason: blocked } : {})}
                    >
                      {W.startNew}
                    </Button>
                  ) : (
                    <Button
                      onPress={() => setAsking(true)}
                      kind="primary"
                      disabled={Boolean(blocked)}
                      {...(blocked ? { reason: blocked } : {})}
                    >
                      {W.terminate}
                    </Button>
                  )}
                  <TextLink to={AWS_PATH}>{W.back}</TextLink>
                </Cluster>
              )}
            </Stack>
          );
        }}
      </Load>
    </Page>
  );
}
