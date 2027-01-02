// CRSP884 (decision 0010): the Add an AWS machine wizard. The Add a machine page opens it from its AWS row while AWS is connected.
// The shared wizard owns the steps, the lock and the busy state; this page passes data only (UX-54). The words are in
// `awsMachineWords.ts` (design system content.md, "AWS machine words, CRSP884").
import {
  BulletList,
  ChoiceField,
  Message,
  Page,
  PageHeader,
  Stack,
  Text,
  TextField,
  TextLink,
  Wizard,
  type WizardPhase,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorText, unwrap, useClient, type Schemas } from '../../api/api';
import { useSession } from '../../auth/session';
import { AWS_PATH } from '../crsp/setup/configuration/configPaths';
import { AWS_MACHINE_WORDS as W } from './awsMachineWords';
import { SIZE_FACTS } from './awsSizes';

type Connection = Schemas['AwsConnection'];
type CloudMachine = Schemas['AwsCloudMachine'];
type Fleet = Schemas['AwsCloudMachines'];

export function AddAwsMachinePage() {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(0);
  const [conn, setConn] = useState<Connection | undefined>(undefined);
  const [fleet, setFleet] = useState<Fleet | undefined>(undefined);
  const [system, setSystem] = useState('linux-x64');
  const [size, setSize] = useState('');
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [made, setMade] = useState<CloudMachine | undefined>(undefined);
  const blocked = session.can('admin') ? undefined : session.whyNot('admin');

  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const [c, f] = await Promise.all([
          unwrap(client.GET('/api/v1/aws/connection')),
          unwrap(client.GET('/api/v1/aws/machines')),
        ]);
        if (!on) return;
        setConn(c);
        setFleet(f);
        setPhase('first-run');
      } catch (e) {
        if (!on) return;
        setProblem(errorText(e));
        setPhase('failed');
      }
    })();
    return () => {
      on = false;
    };
  }, [client]);

  const connected = conn?.state === 'connected' || conn?.state === 'expiring';
  const arch = system === 'linux-arm64' ? 'c7g' : 'c7a';
  const sizes = (conn?.limits?.instance_types ?? []).filter((t) => t.startsWith(arch));
  const chosen = sizes.includes(size) ? size : (sizes[0] ?? '');
  const facts = SIZE_FACTS[chosen];
  const toSystem = () => {
    setProblem(undefined);
    setPhase('planning');
    setStep(0);
  };
  const toSize = () => {
    setProblem(undefined);
    setSize(chosen);
    setPhase('planning');
    setStep(1);
  };
  const toReview = () => {
    if (!chosen) return setProblem(W.noSize);
    setProblem(undefined);
    setPhase('ready-to-review');
    setStep(2);
  };
  const make = async () => {
    setPhase('running');
    try {
      const m = await unwrap(
        client.POST('/api/v1/aws/machines', {
          body: {
            type: chosen,
            system: system as 'linux-x64' | 'linux-arm64',
            ...(name.trim() ? { name: name.trim() } : {}),
          },
        }),
      );
      setMade(m);
      setProblem(undefined);
      setPhase('done');
      setStep(3);
    } catch (e) {
      setProblem(errorText(e));
      setPhase('failed');
      setStep(2);
    }
  };

  let body;
  let primary:
    | {
        label: string;
        onPress: () => void;
        disabled?: boolean;
        reason?: string;
        busyLabel?: string;
      }
    | undefined;
  if (phase === 'first-run') {
    body = connected ? (
      <Stack>
        <Text>{W.firstTitle}</Text>
        <BulletList items={W.firstLines} />
      </Stack>
    ) : (
      <Stack>
        <Message tone="needs-you">{W.notConnected}</Message>
        <TextLink to={AWS_PATH}>{W.openSetup}</TextLink>
      </Stack>
    );
    primary = {
      label: W.start,
      onPress: toSystem,
      disabled: !connected || Boolean(blocked),
      ...(!connected ? { reason: W.notConnected } : blocked ? { reason: blocked } : {}),
    };
  } else if (step === 0) {
    body = (
      <Stack>
        <ChoiceField
          label={W.system}
          help={W.systemHelp}
          value={system}
          choices={W.systems}
          onChange={(v) => setSystem(v)}
        />
      </Stack>
    );
    primary = { label: W.next, onPress: toSize };
  } else if (step === 1) {
    body = (
      <Stack>
        {sizes.length > 0 ? (
          <ChoiceField
            label={W.size}
            help={W.sizeHelp}
            value={chosen}
            choices={sizes.map((t) => ({
              value: t,
              label:
                t +
                ': ' +
                W.sizeLabel(
                  SIZE_FACTS[t]?.cpus ?? 0,
                  SIZE_FACTS[t]?.gb ?? 0,
                  SIZE_FACTS[t]?.usd ?? 0,
                ),
            }))}
            onChange={(v) => setSize(v)}
          />
        ) : (
          <Message tone="needs-you">{W.noSize}</Message>
        )}
        <TextField label={W.name} help={W.nameHelp} value={name} onChange={setName} />
        {problem ? <Message tone="problem">{problem}</Message> : null}
      </Stack>
    );
    primary = {
      label: W.next,
      onPress: toReview,
      disabled: sizes.length === 0,
      ...(sizes.length === 0 ? { reason: W.noSize } : {}),
    };
  } else if (step === 2) {
    body = (
      <Stack>
        <BulletList
          items={W.reviewLines(
            conn?.region ?? '',
            chosen,
            W.systems.find((s) => s.value === system)?.label ?? system,
          )}
        />
        <Text>
          {W.costLine(facts?.usd ?? 0, fleet?.spent_usd ?? 0, fleet?.monthly_usd ?? 0)}
        </Text>
        <Text tone="muted">{W.costNote}</Text>
        {problem ? <Message tone="problem">{problem}</Message> : null}
      </Stack>
    );
    primary = { label: W.make, busyLabel: W.makeBusy, onPress: () => void make() };
  } else {
    body = (
      <Stack>
        <Message tone="done">{W.doneLine}</Message>
      </Stack>
    );
  }

  return (
    <Page>
      <PageHeader title={W.wizardName} />
      <Wizard
        name={W.wizardName}
        steps={W.steps}
        current={step}
        phase={phase}
        reading="Reading the AWS connection"
        firstStep={0}
        review={phase === 'ready-to-review'}
        noBack={phase === 'first-run' || phase === 'running' || phase === 'done'}
        primary={primary ?? { label: W.next, onPress: () => undefined }}
        onBack={() => {
          setPhase(step === 2 ? 'planning' : 'planning');
          setStep(Math.max(0, step - 1));
        }}
        onStartAgain={() => {
          setMade(undefined);
          setPhase('first-run');
          setStep(0);
        }}
        onTryAgain={() => {
          setProblem(undefined);
          setPhase('ready-to-review');
          setStep(2);
        }}
        donePrimary={{
          label: W.openMachine,
          onPress: () => void navigate(`/pool/machines/cloud/${made?.id ?? ''}`),
        }}
        doneSecondary={{
          label: W.addAnother,
          onPress: () => {
            setMade(undefined);
            setName('');
            setPhase('planning');
            setStep(0);
          },
        }}
      >
        {body}
      </Wizard>
    </Page>
  );
}
