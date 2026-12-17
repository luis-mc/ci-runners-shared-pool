// Sign-in and first run: the setup page (web-console 4.1, R5.14..R5.19). Without a setup link it says how to
// get one. With one it shows the three first-run wizards in order; a later one is greyed until the one before
// it is done (UX-5).
import {
  ActionBar,
  Button,
  ChoiceField,
  ExternalButton,
  Facts,
  FileField,
  Loading,
  Failed,
  Message,
  Page,
  PageHeader,
  Section,
  Stack,
  Text,
  TextAreaField,
  TextField,
  Wizard,
  JoinTable,
  formatDateTime,
  postForm,
  type WizardPhase,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, useQuestion } from '../../api/hooks';
import { setupSteps } from '../../api/setupSteps';
import { safeAppUrl } from '../../auth/CallbackGuide';
import { signInUrl, useSession } from '../../auth/session';
import { withFirstRepository } from '../../shell/Shell';
import { Ask } from '../common';
import { AddMachineWizard } from '../machines/AddMachine';
import { useMachineJoins } from '../../api/machineJoins';
import { actOnNeed, joinTableRows, useJoinRows } from '../machines/joinTracker';
import { JOIN_TABLE_LABELS } from '../machines/joinWords';
import { ReadyDoor, needsEngine } from '../dependencies/ReadyDoor';
import { TurnOnPoolWizard } from '../repositories/TurnOnPool';
import { FirstRunConsents, ThisPcLine } from './FirstRunConsents';
import { FIRST_RUN_WORDS as FR } from './firstRunWords';
import { POOL_PATH, REPOSITORIES_PATH } from '../crsp/common/paths';

type SetupState = Schemas['SetupState'];

const CONNECT_STEPS = ['Account', 'Review', 'Creating the App', 'Done'] as const;
// An App made earlier: crsp checks it with GitHub instead of making one (CRSP496).
const REUSE_STEPS = ['Account', 'Review', 'Checking the App', 'Done'] as const;

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const CONNECT_GUIDE = [
  'Choose the GitHub account that will own the crsp App. Nothing is made yet.',
  'Check the account, then go to GitHub.',
  'GitHub makes the App and sends you back here. crsp keeps its key in this computer’s secret store.',
] as const;

// The words for the error code GitHub's redirect brings back (content: Connect GitHub words).
const HALF_MADE =
  'GitHub made the App, but crsp could not save it. Open the App on GitHub and delete it (App settings, Advanced, Delete GitHub App). Then start again.';

export function messageFor(code: string, hasAppUrl: boolean): string {
  if (hasAppUrl) return HALF_MADE;
  switch (code) {
    case 'unavailable':
      return 'crsp could not save the App because the OS secret store is not available. See the doctor. Then start again.';
    case 'github_unavailable':
      return 'GitHub could not be reached. Nothing was changed. Try again.';
    case 'bad_request':
      return 'The link back from GitHub did not work. It ran out or was used already. Start again.';
    case 'conflict':
      return 'An App is already set up.';
    default:
      return 'The App was not created. Start again.';
  }
}

/** The first repository is done when any repository has the pool on, whatever the setup answer says. */
async function withPoolOn(
  client: ReturnType<typeof useClient>,
  s: SetupState,
): Promise<SetupState> {
  if (setupSteps(s).first_repository !== 'todo') return s;
  const on = await unwrap(
    client.GET('/api/v1/github/repositories', {
      params: { query: { pool: 'on', limit: 1 } },
    }),
  )
    .then((r) => r.items.length > 0)
    .catch(() => false);
  return withFirstRepository(s, on);
}

/** The first-run steps, as the page lists them. */
export type FirstRunStep = {
  id: 'connect' | 'pc' | 'machine' | 'repo';
  title: string;
  done: boolean;
};

/** About how long each first-run step takes, said in the header line (CRSP497 D). */
const MINUTES: Record<FirstRunStep['id'], number> = {
  connect: 2,
  pc: 1,
  machine: 5,
  repo: 2,
};

/**
 * The header line of the first run (CRSP497 D): where the person is in the whole setup, what comes next and about
 * how long this step takes. One line, the same words on every visit.
 */
export function journeyLine(all: readonly FirstRunStep[]): string {
  // LOOK420 (N11): This PC needs nothing from the person (its consent is asked under Connect GitHub), so the line counts the steps that do.
  const order = all.filter((o) => o.id !== 'pc');
  const at = order.findIndex((o) => !o.done);
  if (at === -1) return FR.allDone(order.length);
  const now = order[at]!;
  const next = order[at + 1];
  const mins = MINUTES[now.id];
  return `Step ${at + 1} of ${order.length}: ${now.title}. It takes about ${mins} ${mins === 1 ? 'minute' : 'minutes'}.${next ? ` Next: ${next.title}.` : ' This is the last step.'}`;
}

/** What a finished step left, in one line (CRSP497 D): never "<step> is done". */
export const DONE_LINE: Record<FirstRunStep['id'], string> = {
  connect: FR.connectDone,
  pc: 'This PC is in the pool.',
  machine: 'A machine is in the pool.',
  // LOOK420 (N2): the step's own Done step says how many; this line is for a page read again after it.
  repo: FR.repoDone,
};

/** Every first-run step is done. */
export function allDone(s: SetupState): boolean {
  const steps = setupSteps(s);
  return (
    steps.connect_github === 'done' &&
    steps.first_machine === 'done' &&
    steps.first_repository === 'done'
  );
}

/** The words of the name check (content: Connect GitHub reuse words). */
export function nameNoteFor(name: string, suggestion: string | undefined): string {
  return suggestion
    ? `An App named ${name} already exists on GitHub. crsp will use ${suggestion}. Change it if you like, or choose Use an App I already made.`
    : `An App named ${name} already exists on GitHub. Choose another name, or choose Use an App I already made.`;
}

const MAX_KEY_FILE = 16384;

export function ConnectGithubWizard({
  state,
  onDone,
  signedIn = false,
}: {
  state?: SetupState | undefined;
  onDone: () => void;
  /** The person is signed in already: Done goes on, with no second trip to GitHub (LOOK416). */
  signedIn?: boolean;
}) {
  const client = useClient();
  const [params, setParams] = useSearchParams();
  const flow = params.get('app');
  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(1);
  const [type, setType] = useState<'user' | 'organization'>('user');
  const [org, setOrg] = useState('');
  const [how, setHow] = useState<'new' | 'existing'>('new');
  const [name, setName] = useState('crsp-home');
  // The name GitHub said is free (or the suggestion it gave): Next does not ask again for it.
  const [freeName, setFreeName] = useState<string | undefined>(undefined);
  const [nameNote, setNameNote] = useState<string | undefined>(undefined);
  const [reading, setReading] = useState('Reading the controller');
  const [appId, setAppId] = useState('');
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [keyText, setKeyText] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [hookSecret, setHookSecret] = useState('');
  const [made, setMade] = useState<Schemas['GitHubApp'] | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const seen = useRef(false);
  // The error the redirect from GitHub brought; read once, then cleared from the address.
  const [back] = useState(() => ({
    code: params.get('error'),
    appUrl: safeAppUrl(params.get('app_url')),
  }));

  useEffect(() => {
    if (seen.current || !state) return;
    seen.current = true;
    if (state.has_app) {
      setStep(4);
      if (flow === 'created') {
        setPhase('done');
        const next = new URLSearchParams(params);
        next.delete('app');
        next.set('wizard', '1');
        setParams(next, { replace: true });
      } else setPhase('done-after-reload');
      return;
    }
    if (back.code) {
      setStep(4);
      setProblem(messageFor(back.code, back.appUrl !== undefined));
      setPhase('failed');
      const next = new URLSearchParams(params);
      next.delete('error');
      next.delete('app_url');
      next.delete('app');
      next.set('wizard', '1');
      setParams(next, { replace: true });
    } else if (flow === 'started') {
      setStep(3);
      setPhase('paused');
    } else if (flow === 'cancelled') {
      setStep(4);
      setPhase('stopped');
    } else if (flow === 'failed') {
      setStep(4);
      setProblem('GitHub did not create the App.');
      setPhase('failed');
    } else {
      setStep(1);
      setPhase('first-run');
    }
  }, [state, flow, params, setParams, back]);

  /** Asks GitHub whether the name is free. True goes on; false stays on Account with the note. A lookup that fails goes on. */
  const nameIsFree = async (wanted: string): Promise<boolean> => {
    if (wanted === freeName) return true;
    setReading('Checking the name with GitHub');
    const check = await unwrap(
      client.POST('/api/v1/setup/github-app/name-check', { body: { app_name: wanted } }),
    ).catch(() => undefined);
    setReading('Reading the controller');
    if (!check || !check.checked || !check.taken) {
      if (check?.checked) setFreeName(wanted);
      return true;
    }
    setNameNote(nameNoteFor(wanted, check.suggestion));
    if (check.suggestion) {
      setName(check.suggestion);
      setFreeName(check.suggestion);
    }
    setStep(1);
    setPhase('first-run');
    return false;
  };

  const toReview = async () => {
    const e: Record<string, string> = {};
    if (type === 'organization' && !org.trim()) e.org = 'Write the organization.';
    if (how === 'new') {
      if (!name.trim()) e.name = 'Write a name for the App.';
    } else {
      if (!/^[1-9][0-9]*$/.test(appId.trim())) e.appId = 'Write the App ID, a number.';
      if (!keyFile && !keyText.trim())
        e.key = 'Choose the private key file, or paste the key.';
      if (!clientSecret.trim()) e.clientSecret = 'Write the client secret.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    setStep(2);
    setPhase('planning');
    try {
      if (how === 'new') {
        setNameNote(undefined);
        if (!(await nameIsFree(name.trim()))) return;
      }
      // Read the controller once more: an App that exists already must not be made twice.
      const now = await unwrap(client.GET('/api/v1/setup'));
      if (now.has_app) {
        setStep(4);
        setPhase('done-after-reload');
        return;
      }
      setPhase('ready-to-review');
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'The controller did not answer.');
      setStep(4);
      setPhase('failed');
    }
  };

  const create = async () => {
    setStep(3);
    setPhase('running');
    try {
      const form = await unwrap(
        client.POST('/api/v1/setup/github-app', {
          body: {
            account_type: type,
            ...(type === 'organization' ? { organization: org.trim() } : {}),
            app_name: name.trim(),
            console_urls: [window.location.origin],
          },
        }),
      );
      const next = new URLSearchParams(params);
      next.set('app', 'started');
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${next.toString()}`,
      );
      // A same-origin post_url is the review prototype's own page standing for GitHub's: follow it, there is nothing to post.
      if (form.post_url.startsWith('/')) window.location.assign(form.post_url);
      else
        postForm(form.post_url, {
          manifest: JSON.stringify(form.manifest),
          state: form.state,
        });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not start.');
      setStep(4);
      setPhase('failed');
    }
  };

  /** Drops the key and the secrets: a write-only field is never filled in again (components 14). */
  const forgetSecrets = () => {
    setKeyFile(null);
    setKeyText('');
    setClientSecret('');
    setHookSecret('');
  };

  const connectExisting = async () => {
    setStep(3);
    setPhase('running');
    try {
      const pem = keyFile ? await keyFile.text() : keyText.trim();
      const app = await unwrap(
        client.POST('/api/v1/setup/github-app/existing', {
          body: {
            account_type: type,
            ...(type === 'organization' ? { organization: org.trim() } : {}),
            app_id: Number(appId.trim()),
            pem,
            client: { secret: clientSecret.trim() },
            ...(hookSecret.trim() ? { webhook: { secret: hookSecret.trim() } } : {}),
            console_urls: [window.location.origin],
          },
        }),
      );
      forgetSecrets();
      setMade(app);
      setStep(4);
      setPhase('done');
    } catch (e) {
      forgetSecrets();
      setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
      setStep(4);
      setPhase('failed');
    }
  };

  const startAgain = () => {
    setParams(new URLSearchParams({ wizard: '1' }), { replace: true });
    setProblem(undefined);
    forgetSecrets();
    setStep(1);
    setPhase('first-run');
  };

  const app = made ?? state?.app;
  const existing = how === 'existing';
  let body;
  if (step <= 1)
    body = (
      <Stack>
        <ChoiceField
          label="Account"
          help="The GitHub account that owns the App."
          value={type}
          onChange={(v) => setType(v as 'user' | 'organization')}
          choices={[
            { value: 'user', label: 'My personal account' },
            { value: 'organization', label: 'An organization' },
          ]}
        />
        {type === 'organization' ? (
          <TextField
            label="Organization"
            value={org}
            error={errors.org}
            onChange={setOrg}
          />
        ) : null}
        <ChoiceField
          label="GitHub App"
          value={how}
          onChange={(v) => {
            setHow(v as 'new' | 'existing');
            setErrors({});
          }}
          choices={[
            { value: 'new', label: 'Make a new App' },
            { value: 'existing', label: 'Use an App I already made' },
          ]}
        />
        {existing ? (
          <>
            <Text tone="muted">
              GitHub never shows an App's key or secrets again. Use the ones you kept, or
              make new ones on the App's page at GitHub.
            </Text>
            <TextField
              label="App ID"
              help="On the App's page at GitHub, under About."
              value={appId}
              error={errors.appId}
              onChange={setAppId}
              width="short"
            />
            <FileField
              label="Private key file"
              help="The .pem file from the App's page at GitHub, under Private keys."
              accept=".pem"
              error={errors.key}
              validate={(f) =>
                f.size === 0 || f.size > MAX_KEY_FILE
                  ? 'Choose the private key file from GitHub.'
                  : undefined
              }
              onChange={setKeyFile}
            />
            {keyFile ? null : (
              <TextAreaField
                label="Or paste the private key"
                optional
                mono
                rows={4}
                value={keyText}
                onChange={setKeyText}
              />
            )}
            <TextField
              label="Client secret"
              help="On the App's page at GitHub, under Client secrets."
              secret
              value={clientSecret}
              error={errors.clientSecret}
              onChange={setClientSecret}
            />
            <TextField
              label="Webhook secret"
              help="Leave it empty when the App has no webhook."
              optional
              secret
              value={hookSecret}
              onChange={setHookSecret}
            />
          </>
        ) : (
          <>
            <TextField
              label="App name"
              help="GitHub App names are unique across GitHub. crsp checks the name with GitHub before it sends you there."
              value={name}
              error={errors.name}
              onChange={setName}
            />
            {nameNote ? <Message tone="note">{nameNote}</Message> : null}
          </>
        )}
      </Stack>
    );
  else if (step === 2)
    body = existing ? (
      <Stack>
        <Facts
          items={[
            { name: 'App ID', value: appId.trim() },
            { name: 'Account', value: type === 'user' ? 'your personal account' : org },
            {
              name: 'Private key',
              value: keyFile ? `the file ${keyFile.name}` : 'pasted',
            },
            { name: 'Webhook', value: hookSecret.trim() ? 'on' : 'off' },
          ]}
        />
        <Text tone="muted">
          crsp checks the App with GitHub before it keeps anything.
        </Text>
      </Stack>
    ) : (
      <Stack>
        <Facts
          items={[
            { name: 'App name', value: name },
            { name: 'Account', value: type === 'user' ? 'your personal account' : org },
          ]}
        />
        <Text tone="muted">
          GitHub shows the permissions the App asks for before it creates the App.
        </Text>
      </Stack>
    );
  else if (step === 3)
    body = existing ? (
      <Text>Checking the App with GitHub.</Text>
    ) : (
      <Stack>
        {phase === 'paused' ? (
          <Message tone="needs-you">
            Paused. You left for GitHub and the App was not created. Start again to go
            back to GitHub.
          </Message>
        ) : (
          <Text>
            Off to GitHub with the App manifest. GitHub brings you back here with the
            App's keys.
          </Text>
        )}
      </Stack>
    );
  else
    body =
      phase === 'failed' ? (
        <Stack>
          <Message tone="problem">
            {back.code
              ? (problem ?? '')
              : existing
                ? `crsp did not use the App. ${problem ?? ''}`
                : `The App was not created. ${problem ?? ''} Try again.`}
          </Message>
          {back.appUrl ? (
            <ExternalButton href={back.appUrl}>Open the App on GitHub</ExternalButton>
          ) : null}
        </Stack>
      ) : phase === 'stopped' ? (
        <Message tone="note">
          Stopped. GitHub did not create the App. Start again to go back to GitHub.
        </Message>
      ) : (
        <Stack>
          <Message tone="done">
            {made ? 'The GitHub App is connected.' : 'The GitHub App is created.'}
          </Message>
          <Text tone="muted">{FR.connectDone}</Text>
          <Facts
            items={[
              { name: 'App', value: app?.slug ?? 'created' },
              { name: 'Account', value: app?.owner_login ?? 'not reported' },
              {
                name: 'Permissions',
                value: app?.permissions
                  ? Object.keys(app.permissions).join(', ') || 'none'
                  : 'as GitHub gave',
              },
            ]}
          />
        </Stack>
      );

  return (
    <Wizard
      name="Connect GitHub"
      steps={existing ? REUSE_STEPS : CONNECT_STEPS}
      current={step - 1}
      guide={CONNECT_GUIDE[step - 1]}
      firstStep={0}
      phase={phase}
      reading={reading}
      onBack={() => {
        setStep(1);
        setPhase('first-run');
      }}
      onStep={(i) => {
        if (i === 0) {
          setStep(1);
          setPhase('first-run');
        }
      }}
      primary={
        step <= 1
          ? { label: 'Next', onPress: () => void toReview() }
          : existing
            ? {
                label: 'Check and use the App',
                busyLabel: 'Checking the App',
                onPress: () => void connectExisting(),
              }
            : {
                label: 'Create the App',
                busyLabel: 'Creating the App',
                onPress: () => void create(),
              }
      }
      review={step === 2}
      onStartAgain={startAgain}
      onTryAgain={startAgain}
      donePrimary={{
        label: signedIn ? FR.goOn : 'Sign in with GitHub',
        onPress: () => {
          onDone();
          if (!signedIn) window.location.assign(signInUrl('/setup?wizard=1'));
        },
      }}
    >
      {body}
    </Wizard>
  );
}

function SetupPage() {
  const client = useClient();
  // LOOK420 (N2): Turn on's Done step (pull requests, "Run a test job now") stays on the page until the person leaves it.
  const [holding, setHolding] = useState(false);
  const session = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const code = params.get('code');
  const redeemed = useRef(false);
  const [redeemError, setRedeemError] = useState<string | undefined>(undefined);
  const { result, reload } = useLoad(async () => {
    if (code && !redeemed.current) {
      redeemed.current = true;
      try {
        const s = await unwrap(client.POST('/api/v1/setup/redeem', { body: { code } }));
        const next = new URLSearchParams(params);
        next.delete('code');
        next.set('wizard', '1');
        setParams(next, { replace: true });
        return withPoolOn(client, s);
      } catch (e) {
        setRedeemError(e instanceof Error ? e.message : 'The setup link did not work.');
      }
    }
    const s = await unwrap(client.GET('/api/v1/setup'));
    if (!s.has_app && !s.setup_link_redeemed && s.local_setup) {
      // On the controller's own PC the first run opens without a setup link (CRSP496).
      const opened = await unwrap(client.POST('/api/v1/setup/local')).catch(
        () => undefined,
      );
      if (opened) return withPoolOn(client, opened);
    }
    return withPoolOn(client, s);
  }, [code]);

  return (
    <main>
      <Page>
        <PageHeader
          title="Set up the pool"
          lead="From a fresh controller to a first green job."
        />
        {redeemError ? (
          <Message tone="problem">
            The setup link did not work. {redeemError} Get a new link: choose Open in the
            tray menu of the controller's machine.
          </Message>
        ) : null}
        {result.state === 'loading' ? <Loading what="Reading the controller" /> : null}
        {result.state === 'failed' ? (
          <Failed
            what="Could not load the setup page."
            why={`${result.error.message} Try again.`}
            action={<Button onPress={reload}>Try again</Button>}
          />
        ) : null}
        {result.state === 'ready' ? (
          <Checklist
            state={result.data}
            signedIn={session.state.status === 'ready'}
            reload={reload}
            holding={holding}
            onHold={setHolding}
          />
        ) : null}
        {result.state === 'ready' &&
        !holding &&
        allDone(result.data) &&
        session.state.status === 'ready' ? (
          <ActionBar
            primary={
              <Button kind="primary" onPress={() => void navigate('/')}>
                Open the overview
              </Button>
            }
          />
        ) : null}
      </Page>
    </main>
  );
}

function Checklist({
  state,
  signedIn,
  reload,
  holding,
  onHold,
}: {
  state: SetupState;
  signedIn: boolean;
  reload: () => void;
  holding: boolean;
  onHold: (on: boolean) => void;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // LOOK423 (R3-2, D807): Turn on opens as soon as one machine is Ready (This PC counts from step 1); the others go on joining in the background.
  const { anyReady: oneReady } = useMachineJoins();
  const link = state.setup_link_redeemed || params.has('code');
  if (!state.has_app && !link)
    return (
      <Section title="Get a setup link">
        <Message tone="needs-you" action={<Button onPress={reload}>Try again</Button>}>
          This controller has no GitHub App yet. Open the setup page through a setup link:
          choose Open in the tray menu of the controller's machine. When this page opens
          from that link, press Try again.
        </Message>
      </Section>
    );
  const s = setupSteps(state);
  // LOOK416 (D791, D802): no "Name the pool" step (the pool is crsp-home; Rename is in the Pool tab). The checklist has four steps:
  // Connect GitHub, This PC (its consent is asked under Connect GitHub and it joins at once), Add machines, Turn on repositories.
  const order: FirstRunStep[] = [
    { id: 'connect', title: 'Connect GitHub', done: s.connect_github === 'done' },
    { id: 'pc', title: 'This PC', done: s.connect_github === 'done' },
    { id: 'machine', title: 'Add machines', done: s.first_machine === 'done' },
    {
      id: 'repo',
      title: 'Turn on repositories',
      // LOOK420 (N2): the step is open while its Done step is read.
      done: s.first_repository === 'done' && !holding,
    },
  ];
  const current = order.findIndex((o) => !o.done);
  return (
    <Stack>
      {state.local_setup && !state.has_app ? <RestoreFromBackup /> : null}
      <Text>{journeyLine(order)}</Text>
      {order.map((o, i) => (
        <Section key={o.id} title={o.title}>
          {o.id === 'connect' && (i === current || (o.done && !signedIn)) ? (
            <Stack>
              {o.done ? null : <FirstRunConsents />}
              <ConnectGithubWizard state={state} onDone={reload} signedIn={signedIn} />
            </Stack>
          ) : o.id === 'pc' && o.done ? (
            <ThisPcLine to={POOL_PATH} />
          ) : o.id === 'machine' && o.done && signedIn ? (
            <FirstMachineDone state={state} />
          ) : o.done && i !== current ? (
            <Message tone="done">{DONE_LINE[o.id]}</Message>
          ) : i > current &&
            current !== -1 &&
            !(o.id === 'repo' && oneReady && order[current]?.id === 'machine') ? (
            <Text tone="muted">
              This waits for {order[i - 1]?.title ?? 'the step before'}.
            </Text>
          ) : o.id === 'connect' ? (
            <ConnectGithubWizard state={state} onDone={reload} signedIn={signedIn} />
          ) : !signedIn ? (
            <Stack>
              <Text>Sign in with GitHub to go on.</Text>
              <Button
                onPress={() => window.location.assign(signInUrl('/setup?wizard=1'))}
              >
                Sign in with GitHub
              </Button>
            </Stack>
          ) : o.id === 'machine' ? (
            <Stack>
              <Text tone="muted">{FR.machinesLead}</Text>
              {/* LOOK425 (R4-4): no "That is all my computers": Turn on is open from the first Ready machine and closes this step. */}
              <AddMachineWizard onDone={reload} />
            </Stack>
          ) : (
            <TurnOnPoolWizard
              onDone={() => {
                onHold(true);
                reload();
              }}
              // The shared Turn on wizard's Open the overview ends the first run (port T13 gives it `onLeave`; a wizard without it ignores it).
              {...{
                onLeave: () => {
                  onHold(false);
                  void navigate('/');
                },
              }}
            />
          )}
        </Section>
      ))}
    </Stack>
  );
}

/**
 * First run on the controller's own PC with a backup in its data folder (CRSP496): restore the newest good backup
 * with the same restore the owner uses (operations R5.25), or connect GitHub below. It shows nothing when there is
 * no backup.
 */
export function RestoreFromBackup() {
  const client = useClient();
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/setup/local/backups')), []);
  const newest = result.state === 'ready' ? result.data.items[0] : undefined;
  const [started, setStarted] = useState<string | undefined>(undefined);
  const restore = useQuestion(
    async () => {
      if (!newest) return;
      await unwrap(
        client.POST('/api/v1/setup/local/backups/{backupId}/restore', {
          params: { path: { backupId: newest.id }, query: { confirm: true } },
        }),
      );
      setStarted(newest.file);
    },
    () => undefined,
  );
  if (!newest) return null;
  return (
    <Section title="Restore from a backup">
      {started ? (
        <Message tone="done">
          Restoring {started}. The controller restarts with the backup. Reload this page
          in a minute, then sign in.
        </Message>
      ) : (
        <Stack>
          <Text>
            This controller has a backup. Restore it to bring back the pool as it was, or
            connect GitHub below to start fresh.
          </Text>
          <Facts
            items={[
              { name: 'Backup', value: newest.file },
              { name: 'Made', value: formatDateTime(newest.created_at) },
            ]}
          />
          <Button
            onPress={() =>
              restore.ask([
                `The database of this controller is replaced by ${newest.file}.`,
                'The config file is replaced when the backup holds one.',
                'The current state is backed up first.',
                'The controller restarts.',
              ])
            }
          >
            Restore from a backup
          </Button>
        </Stack>
      )}
      <Ask
        title="Restore from this backup?"
        action="Restore"
        busyLabel="Restoring"
        q={restore.question}
        busy={restore.busy}
        error={restore.error}
        onCancel={restore.cancel}
        onConfirm={() => void restore.confirm()}
      />
    </Section>
  );
}

/**
 * The first-machine step once Turn on is done (LOOK420, N1, D804): it names the machines in the pool.
 * The controller runs its own agent, so on a fresh install this PC is the first of them (machines R5.1). Later machines are added in
 * Setup > Machines.
 */
export function FirstMachineDone({ state }: { state?: SetupState }) {
  const client = useClient();
  // LOOK423 (D807): a machine that is still joining when Turn on is done goes on in the background; its row stays here, with its button.
  const joinRows = useJoinRows(true);
  const joins = joinRows.rows;
  const [actingId, setActingId] = useState<string | undefined>(undefined);
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/machines')), [], [state]);
  const own =
    result.state === 'ready'
      ? result.data.items.find((m) => m.is_controller || m.name.endsWith('(this PC)'))
      : undefined;
  const host = own ? (own.facts?.host_name ?? own.name) : undefined;
  // LOOK425 (R4-3): the done line names only the machines that are Ready; a machine still joining or needing the person is counted below it.
  const readyNames = new Set(
    (joins ?? []).filter((m) => m.state === 'ready').map((m) => m.name),
  );
  const others =
    result.state === 'ready'
      ? result.data.items
          .filter((m) => m.id !== own?.id && (!joins || readyNames.has(m.name)))
          .map((m) => m.name)
      : [];
  const notReady = (joins ?? []).filter((m) => m.state !== 'ready');
  const needYou = notReady.filter((m) => m.state === 'needs_you').length;
  // DEP13: every online machine of the pool that cannot run Linux containers gets the door; an offline one gets none (DEP12).
  const noEngine =
    result.state === 'ready'
      ? result.data.items.filter(
          (m) => m.online && needsEngine(m, 'linux') && !m.backends.some((b) => b.usable),
        )
      : [];
  return (
    <Stack>
      {notReady.length > 0 ? (
        <Message tone="needs-you">
          {FR.machinesPending(needYou, notReady.length - needYou)}
        </Message>
      ) : null}
      {notReady.length > 0 ? (
        <Text>{host ? FR.machinesIn(host, others) : DONE_LINE.machine}</Text>
      ) : (
        <Message tone="done">
          {host ? FR.machinesIn(host, others) : DONE_LINE.machine}
        </Message>
      )}
      {noEngine.map((m) => (
        <ReadyDoor
          key={m.id}
          machine={m}
          os="linux"
          kind="ephemeral"
          back={POOL_PATH}
          words={`No container engine answers on ${m.name}. Linux runners need one.`}
        />
      ))}
      {joins && joins.some((m) => m.state !== 'ready') ? (
        <JoinTable
          rows={joinTableRows(
            joins,
            (m, need) => {
              setActingId(m.id);
              void actOnNeed(client, need)
                .catch(() => undefined)
                .finally(() => {
                  setActingId(undefined);
                  joinRows.reload();
                });
            },
            actingId,
          )}
          labels={JOIN_TABLE_LABELS}
        />
      ) : null}
      {/* LOOK420 (N1): more machines are added later, in Setup > Machines. */}
      <Text tone="muted">{FR.machinesLater}</Text>
    </Stack>
  );
}

/** The first-run parameters of /setup: the setup link's code, GitHub's way back (step, app, error) and the wizard link. */
const FIRST_RUN_PARAMS = ['code', 'step', 'app', 'app_url', 'error', 'wizard'] as const;

/**
 * /setup is two things (LOOK56): with a first-run parameter it is the first-run page, which works without a
 * session; without one it is the Setup section, which opens on its first tab, Repositories (LOOK192). The setup link and GitHub's way back
 * come from the controller, so the first-run page stays at this address.
 */
export function SetupEntry() {
  const [params] = useSearchParams();
  if (FIRST_RUN_PARAMS.some((k) => params.has(k))) return <SetupPage />;
  return <Navigate to={REPOSITORIES_PATH} replace />;
}
